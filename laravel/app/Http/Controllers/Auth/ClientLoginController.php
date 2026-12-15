<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Auth\MobileTokens;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class ClientLoginController extends Controller
{
    public function web(Request $request): Response
    {
        $url = config('clients.web_url');
        $response = $request->header('X-Inertia') ? Inertia::location($url) : redirect()->away($url);
        $response->headers->set('Cache-Control', 'no-store');

        return $response;
    }

    public function startMobile(Request $request): RedirectResponse
    {
        $input = $request->validate([
            'code_challenge' => ['required', 'string', 'regex:/\A[A-Za-z0-9_-]{43}\z/'],
        ]);

        $request->session()->forget('mobile.callback');
        $request->session()->put('mobile.login', [
            'challenge' => $input['code_challenge'],
            'expires_at' => now()->addMinutes(15)->timestamp,
        ]);

        return to_route('auth.mobile.authorize')->header('Referrer-Policy', 'no-referrer');
    }

    public function authorizeMobile(Request $request): Response
    {
        $callbackUrl = $request->session()->get('mobile.callback');
        $response = Inertia::render('auth/mobile-authorize', [
            'email' => $request->user()->email,
            'canAuthorize' => $this->challenge($request) !== null,
            'callbackUrl' => $callbackUrl,
        ])->toResponse($request);

        $response->headers->set('Cache-Control', 'no-store, private');
        $response->headers->set('Referrer-Policy', 'no-referrer');

        return $response;
    }

    public function approveMobile(Request $request, MobileTokens $tokens): RedirectResponse
    {
        $challenge = $this->challenge($request);
        abort_if($challenge === null, 419, 'Open JIMUN Expo to restart sign-in.');

        $code = $tokens->issueLoginCode($request->user(), $challenge);
        $request->session()->forget('mobile.login');

        return to_route('auth.mobile.authorize')->with('mobile.callback', config('clients.mobile_redirect_uri').'?code='.$code);
    }

    public function switchAccount(Request $request): RedirectResponse
    {
        $attempt = $request->session()->get('mobile.login');
        abort_if($this->challenge($request) === null, 419, 'Open JIMUN Expo to restart sign-in.');

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        $request->session()->put('mobile.login', $attempt);

        return to_route('auth.mobile.authorize');
    }

    private function challenge(Request $request): ?string
    {
        $attempt = $request->session()->get('mobile.login');

        return $attempt && $attempt['expires_at'] > now()->timestamp ? $attempt['challenge'] : null;
    }
}
