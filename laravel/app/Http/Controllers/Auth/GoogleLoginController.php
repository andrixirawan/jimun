<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Auth\GoogleAccounts;
use App\Http\Controllers\Controller;
use App\Models\User;
use GuzzleHttp\Exception\GuzzleException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\LoginResponse;
use Laravel\Fortify\Events\TwoFactorAuthenticationChallenged;
use Laravel\Fortify\Features;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\GoogleProvider;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Response;

class GoogleLoginController extends Controller
{
    public function __construct(private GoogleAccounts $accounts) {}

    public static function configured(): bool
    {
        return filled(config('services.google.client_id')) && filled(config('services.google.client_secret'));
    }

    public function redirect(Request $request): RedirectResponse
    {
        $request->session()->forget('google.link_user_id');

        return $this->provider()->redirect();
    }

    public function link(Request $request): Response
    {
        $request->session()->put('google.link_user_id', $request->user()->id);
        $redirect = $this->provider()->redirect();

        return $request->header('X-Inertia')
            ? Inertia::location($redirect->getTargetUrl())
            : $redirect;
    }

    public function callback(Request $request): Response
    {
        $state = $request->query('state');
        $sessionState = $request->session()->get('state');

        if (! is_string($state) || ! is_string($sessionState) || ! hash_equals($sessionState, $state)) {
            return $this->failure('Google sign-in expired. Please try again.', $request->user() !== null);
        }

        $linkUserId = $request->session()->pull('google.link_user_id');
        $linking = $linkUserId !== null;

        if (! is_string($request->query('code')) || $request->query('error') !== null) {
            $request->session()->forget(['state', 'code_verifier']);

            return $this->failure('Google sign-in was cancelled. Please try again.', $linking);
        }

        if ($linking && $request->user()?->id !== $linkUserId) {
            $request->session()->forget(['state', 'code_verifier']);

            return $this->failure('Confirm your account before connecting Google.', false);
        }

        try {
            $google = $this->provider()->user();
        } catch (InvalidStateException|GuzzleException) {
            return $this->failure('Google sign-in could not be completed. Please try again.', $linking);
        }

        $profile = $google instanceof GoogleUser ? $google->getRaw() : [];
        $subject = $profile['sub'] ?? $google->getId();
        $email = Str::lower((string) $google->getEmail());

        if (! is_string($subject) || blank($subject) || strlen($subject) > 255
            || ! filter_var($email, FILTER_VALIDATE_EMAIL) || ($profile['email_verified'] ?? false) !== true) {
            return $this->failure('Choose a Google account with a verified email address.', $linking);
        }

        if ($linking) {
            $owner = User::where('google_id', $subject)->first();

            return $this->connect($request->user(), $owner, $subject, $email);
        }

        if ($request->user()) {
            return $this->failure('Sign out before using a different Google account.', true);
        }

        $hostedDomain = $profile['hd'] ?? null;

        try {
            $user = $this->accounts->resolve($subject, $email, (string) $google->getName(), is_string($hostedDomain) ? $hostedDomain : null);
        } catch (ValidationException $exception) {
            return $this->failure($exception->errors()['google'][0]);
        }

        $request->session()->forget(['login.id', 'login.remember']);
        $picture = $google->getAvatar();
        $request->session()->put('google.login_avatar', [
            'user_id' => $user->id,
            'url' => $picture,
            'expires_at' => time() + 300,
        ]);

        if (Features::enabled(Features::twoFactorAuthentication()) && $user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->regenerate(destroy: true);
            $request->session()->put(['login.id' => $user->id, 'login.remember' => false]);
            TwoFactorAuthenticationChallenged::dispatch($user);

            return to_route('two-factor.login');
        }

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return app(LoginResponse::class)->toResponse($request);
    }

    private function connect(User $current, ?User $owner, string $subject, string $email): RedirectResponse
    {
        if (Str::lower($current->email) !== $email || ($owner && ! $owner->is($current))
            || ($current->google_id !== null && $current->google_id !== $subject)) {
            return $this->failure('Choose the Google account that matches your JIMUN email.', true);
        }

        if (! $this->accounts->attach($current, $subject)) {
            return $this->failure('Google could not be connected. Check the email and Google connection on your account.', true);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Google account connected.']);

        return to_route('security.edit');
    }

    private function provider(): Provider
    {
        abort_unless(self::configured(), 503, 'Google sign-in is not configured.');

        $provider = Socialite::driver('google');

        if ($provider instanceof GoogleProvider) {
            $provider->enablePKCE();
        }

        return $provider;
    }

    private function failure(string $message, bool $linking = false): RedirectResponse
    {
        return to_route($linking ? 'security.edit' : 'login')->withErrors(['google' => $message]);
    }
}
