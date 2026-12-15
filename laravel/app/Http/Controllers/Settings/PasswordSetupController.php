<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Notifications\PasswordSetupLink;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Inertia\Inertia;
use Laravel\Fortify\Actions\CompletePasswordReset;
use Laravel\Fortify\Contracts\ResetsUserPasswords;

class PasswordSetupController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        $status = Password::broker(config('fortify.passwords'))->sendResetLink(
            ['id' => $user->id, 'email' => $user->email],
            function (User $recipient, string $token): void {
                $recipient->notify(new PasswordSetupLink($token));
            },
        );

        if ($status !== Password::RESET_LINK_SENT) {
            return to_route('security.edit')->withErrors(['password_setup' => __($status)]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Check your email for a link to set your password.')]);

        return to_route('security.edit');
    }

    public function edit(Request $request, string $token): RedirectResponse
    {
        $user = $request->user();
        $valid = Password::broker(config('fortify.passwords'))->tokenExists($user, $token);

        if ($valid) {
            $request->session()->put('password_setup', ['user_id' => $user->id, 'token' => $token]);
        }

        $response = $valid
            ? to_route('security.edit', ['set_password' => 1])
            : to_route('security.edit')->withErrors(['password_setup' => __(Password::INVALID_TOKEN)]);

        return $response->withHeaders(['Cache-Control' => 'no-store, private', 'Referrer-Policy' => 'no-referrer']);
    }

    public function update(Request $request, ResetsUserPasswords $resetPassword, CompletePasswordReset $completeReset, StatefulGuard $guard): RedirectResponse
    {
        $user = $request->user();
        $token = $request->session()->get('password_setup.token');

        if (! is_string($token) || $request->session()->get('password_setup.user_id') !== $user->id) {
            return to_route('security.edit')->withErrors(['password_setup' => __(Password::INVALID_TOKEN)]);
        }

        $input = $request->validate([
            'password' => ['required', 'string'],
            'password_confirmation' => ['required', 'string'],
        ]);

        $status = Password::broker(config('fortify.passwords'))->reset(
            [...$input, 'id' => $user->id, 'email' => $user->email, 'token' => $token],
            function (User $account) use ($resetPassword, $completeReset, $guard, $input): void {
                $resetPassword->reset($account, $input);
                $completeReset($guard, $account);
            },
        );

        $request->session()->forget('password_setup');

        if ($status !== Password::PASSWORD_RESET) {
            return to_route('security.edit')->withErrors(['password_setup' => __($status)]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('You can now sign in with your email and password.')]);

        return to_route('security.edit');
    }
}
