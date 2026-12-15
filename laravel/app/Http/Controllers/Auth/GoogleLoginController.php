<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Fortify\CreateNewUser;
use App\Http\Controllers\Controller;
use App\Models\User;
use GuzzleHttp\Exception\GuzzleException;
use Illuminate\Auth\Events\Registered;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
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

    public function callback(Request $request, CreateNewUser $createUser): Response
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

        $user = User::where('google_id', $subject)->first();

        if ($linking) {
            return $this->connect($request->user(), $user, $subject, $email);
        }

        if ($request->user()) {
            return $this->failure('Sign out before using a different Google account.', true);
        }

        if (! $user) {
            $hostedDomain = $profile['hd'] ?? null;
            $googleManagesEmail = str_ends_with($email, '@gmail.com') || (is_string($hostedDomain) && filled($hostedDomain));
            $user = $this->linkOrCreateUser($createUser, (string) $google->getName(), $email, $subject, $googleManagesEmail);

            if ($user instanceof RedirectResponse) {
                return $user;
            }
        }

        $request->session()->forget(['login.id', 'login.remember']);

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

    private function linkOrCreateUser(CreateNewUser $createUser, string $name, string $email, string $subject, bool $googleManagesEmail): User|RedirectResponse
    {
        $matches = User::whereRaw('lower(email) = ?', [$email])->limit(2)->get();
        $user = $matches->first();

        if ($user) {
            if (! $googleManagesEmail || $matches->count() !== 1 || Str::lower($user->email) !== $email) {
                return $this->failure('Sign in with your password or passkey, then choose Connect Google under Settings → Security.');
            }

            if (! $user->hasVerifiedEmail()) {
                return $this->failure('Verify your JIMUN email before connecting Google. If you need to recover access, choose Set or reset password.');
            }

            return $this->attachGoogleAccount($user, $subject)
                ?? $this->failure('Google could not be connected to this account. Review your Google connection under Settings → Security.');
        }

        try {
            $user = DB::transaction(function () use ($createUser, $name, $email, $subject, $googleManagesEmail): User {
                $password = Str::password(64);
                $user = $createUser->create([
                    'name' => Str::limit(trim($name) ?: $email, 255, ''),
                    'email' => $email,
                    'password' => $password,
                    'password_confirmation' => $password,
                ]);

                $user->google_id = $subject;

                if ($googleManagesEmail) {
                    $user->markEmailAsVerified();
                } else {
                    $user->save();
                }

                return $user;
            }, 3);
        } catch (UniqueConstraintViolationException|ValidationException) {
            return User::where('google_id', $subject)->first()
                ?? $this->failure('Google sign-in could not be completed. Try again or connect Google under Settings → Security.');
        }

        event(new Registered($user));

        return $user;
    }

    private function connect(User $current, ?User $owner, string $subject, string $email): RedirectResponse
    {
        if (Str::lower($current->email) !== $email || ($owner && ! $owner->is($current))
            || ($current->google_id !== null && $current->google_id !== $subject)) {
            return $this->failure('Choose the Google account that matches your JIMUN email.', true);
        }

        if (! $this->attachGoogleAccount($current, $subject)) {
            return $this->failure('Google could not be connected. Check the email and Google connection on your account.', true);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Google account connected.']);

        return to_route('security.edit');
    }

    private function attachGoogleAccount(User $user, string $subject): ?User
    {
        try {
            return DB::transaction(function () use ($user, $subject): ?User {
                $account = User::whereKey($user->id)->lockForUpdate()->first();

                if (! $account || $account->email !== $user->email || ! $account->hasVerifiedEmail()
                    || ($account->google_id !== null && $account->google_id !== $subject)) {
                    return null;
                }

                if ($account->google_id === null) {
                    $account->google_id = $subject;
                    $account->save();
                }

                return $account;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            return null;
        }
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
