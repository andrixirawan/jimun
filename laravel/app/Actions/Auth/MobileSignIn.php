<?php

namespace App\Actions\Auth;

use App\Actions\Users\ProfileAvatar;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Events\TwoFactorAuthenticationChallenged;
use Laravel\Fortify\Events\ValidTwoFactorAuthenticationCodeProvided;
use Laravel\Fortify\Features;

class MobileSignIn
{
    public function __construct(
        private MobileTokens $tokens,
        private SendLoginNotification $notification,
        private ProfileAvatar $avatars,
    ) {}

    public function start(User $user, Request $request, ?string $googleId = null, ?string $picture = null): JsonResponse
    {
        if (Features::enabled(Features::twoFactorAuthentication()) && $user->hasEnabledTwoFactorAuthentication()) {
            $credential = $googleId === null
                ? ['password_fingerprint' => hash('sha256', $user->password)]
                : ['google_id' => $googleId, 'picture' => $picture];

            $ticket = Str::random(64);
            Cache::put($this->ticketKey($ticket), ['user_id' => $user->id, ...$credential], now()->addMinutes(5));
            TwoFactorAuthenticationChallenged::dispatch($user);

            return $this->response(['two_factor_token' => $ticket]);
        }

        $issued = $this->tokens->issue($user);
        $this->avatars->importGoogle($user, $picture);
        $this->notification->send($user, $request, 'Aplikasi JIMUN', $googleId === null ? 'Email' : 'Google');

        return $this->response($issued);
    }

    public function verify(Request $request, TwoFactorAuthenticationProvider $provider): JsonResponse
    {
        $input = $request->validate([
            'two_factor_token' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
            'code' => ['required_without:recovery_code', 'prohibits:recovery_code', 'string', 'regex:/\A[0-9]{6}\z/'],
            'recovery_code' => ['required_without:code', 'prohibits:code', 'string', 'max:128'],
        ]);

        $key = $this->ticketKey($input['two_factor_token']);
        $attempt = Cache::get($key);
        abort_unless(is_array($attempt) && Features::enabled(Features::twoFactorAuthentication()), 401, 'Verifikasi sudah berakhir. Silakan masuk kembali.');

        $userId = $attempt['user_id'] ?? null;
        $passwordFingerprint = $attempt['password_fingerprint'] ?? null;
        $googleId = $attempt['google_id'] ?? null;
        abort_unless(is_int($userId) && (is_string($passwordFingerprint) || is_string($googleId)), 401, 'Verifikasi sudah berakhir. Silakan masuk kembali.');

        $limit = 'auth:mobile:google:2fa:user:'.$userId;
        $login = Cache::lock($limit.':lock', 15)->get(function () use ($userId, $passwordFingerprint, $googleId, $limit, $key, $input, $provider): array {
            abort_unless(Cache::has($key), 401, 'Verifikasi sudah berakhir. Silakan masuk kembali.');
            abort_if(RateLimiter::tooManyAttempts($limit, 5), 429);
            RateLimiter::hit($limit);

            $login = DB::transaction(function () use ($userId, $passwordFingerprint, $googleId, $key, $input, $provider): array {
                $user = User::whereKey($userId)->lockForUpdate()->first();
                abort_unless($user && $user->hasEnabledTwoFactorAuthentication(), 401, 'Verifikasi sudah berakhir. Silakan masuk kembali.');

                $matchesCredential = is_string($passwordFingerprint)
                    ? hash_equals($passwordFingerprint, hash('sha256', $user->password))
                    : $user->google_id === $googleId;
                abort_unless($matchesCredential, 401, 'Verifikasi sudah berakhir. Silakan masuk kembali.');

                if (isset($input['recovery_code'])) {
                    $code = $input['recovery_code'];
                    $valid = in_array($code, $user->recoveryCodes(), true);
                    if ($valid) {
                        $user->replaceRecoveryCode($code);
                    }
                } else {
                    $valid = $provider->verify(decrypt($user->two_factor_secret), $input['code']);
                }

                abort_unless($valid, 422, 'Kode verifikasi keliru. Coba lagi.');

                $issued = $this->tokens->issue($user);
                Cache::forget($key);
                ValidTwoFactorAuthenticationCodeProvided::dispatch($user);

                return ['user' => $user, 'tokens' => $issued];
            }, 3);

            RateLimiter::clear($limit);

            return $login;
        });

        abort_unless(is_array($login), 409, 'Verifikasi sedang diproses. Coba lagi.');
        $picture = $attempt['picture'] ?? null;
        if (is_string($googleId) && is_string($picture)) {
            $this->avatars->importGoogle($login['user'], $picture);
        }
        $method = is_string($passwordFingerprint) ? 'Email' : 'Google';
        $this->notification->send($login['user'], $request, 'Aplikasi JIMUN', $method.' dan verifikasi dua langkah');

        return $this->response($login['tokens']);
    }

    private function ticketKey(string $ticket): string
    {
        return 'auth:mobile:google:two-factor:'.hash('sha256', $ticket);
    }

    /** @param array<string, mixed> $data */
    private function response(array $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
