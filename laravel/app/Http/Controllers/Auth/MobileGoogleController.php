<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Auth\GoogleAccounts;
use App\Actions\Auth\GoogleIdTokens;
use App\Actions\Auth\MobileTokens;
use App\Actions\Auth\SendLoginNotification;
use App\Http\Controllers\Controller;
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

class MobileGoogleController extends Controller
{
    public function __construct(private SendLoginNotification $notification) {}

    public function challenge(): JsonResponse
    {
        $clientId = $this->clientId();
        $nonce = bin2hex(random_bytes(32));
        Cache::put($this->cacheKey('nonce', $nonce), true, now()->addMinutes(5));

        return $this->response(['client_id' => $clientId, 'nonce' => $nonce]);
    }

    public function login(Request $request, GoogleIdTokens $google, GoogleAccounts $accounts, MobileTokens $tokens): JsonResponse
    {
        $input = $request->validate([
            'id_token' => ['required', 'string', 'max:8192', 'regex:/\A[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\z/'],
            'nonce' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
        ]);

        $clientId = $this->clientId();
        $key = $this->cacheKey('nonce', $input['nonce']);
        abort_unless(Cache::has($key), 401, 'Sesi Google sudah berakhir. Pilih akun lagi.');
        $identity = $google->verify($input['id_token'], $clientId, $input['nonce']);
        abort_unless(Cache::lock($key.':lock', 10)->get(fn (): bool => Cache::forget($key)) === true, 401, 'Sesi Google sudah berakhir. Pilih akun lagi.');

        $user = $accounts->resolve($identity['subject'], $identity['email'], $identity['name'], $identity['hosted_domain']);

        if (Features::enabled(Features::twoFactorAuthentication()) && $user->hasEnabledTwoFactorAuthentication()) {
            $ticket = Str::random(64);
            Cache::put($this->cacheKey('two-factor', $ticket), [
                'user_id' => $user->id,
                'google_id' => $identity['subject'],
            ], now()->addMinutes(5));

            TwoFactorAuthenticationChallenged::dispatch($user);

            return $this->response(['two_factor_token' => $ticket]);
        }

        $issued = $tokens->issue($user);
        $this->notification->send($user, $request, 'Aplikasi JIMUN', 'Google');

        return $this->response($issued);
    }

    public function twoFactor(Request $request, TwoFactorAuthenticationProvider $provider, MobileTokens $tokens): JsonResponse
    {
        $input = $request->validate([
            'two_factor_token' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
            'code' => ['required_without:recovery_code', 'prohibits:recovery_code', 'string', 'regex:/\A[0-9]{6}\z/'],
            'recovery_code' => ['required_without:code', 'prohibits:code', 'string', 'max:128'],
        ]);

        $key = $this->cacheKey('two-factor', $input['two_factor_token']);
        $attempt = Cache::get($key);
        abort_unless(is_array($attempt) && Features::enabled(Features::twoFactorAuthentication()), 401, 'Verifikasi sudah berakhir. Pilih akun Google lagi.');

        $limit = 'auth:mobile:google:2fa:user:'.$attempt['user_id'];
        $login = Cache::lock($limit.':lock', 15)->get(function () use ($attempt, $limit, $key, $input, $provider, $tokens): array {
            abort_unless(Cache::has($key), 401, 'Verifikasi sudah berakhir. Pilih akun Google lagi.');
            abort_if(RateLimiter::tooManyAttempts($limit, 5), 429);
            RateLimiter::hit($limit);

            $login = DB::transaction(function () use ($attempt, $key, $input, $provider, $tokens): array {
                $user = User::whereKey($attempt['user_id'])->lockForUpdate()->first();
                abort_unless($user && $user->google_id === $attempt['google_id'] && $user->hasEnabledTwoFactorAuthentication(), 401, 'Verifikasi sudah berakhir. Pilih akun Google lagi.');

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

                $issued = $tokens->issue($user);
                Cache::forget($key);
                ValidTwoFactorAuthenticationCodeProvided::dispatch($user);

                return ['user' => $user, 'tokens' => $issued];
            }, 3);

            RateLimiter::clear($limit);

            return $login;
        });

        abort_unless(is_array($login), 409, 'Verifikasi sedang diproses. Coba lagi.');
        $this->notification->send($login['user'], $request, 'Aplikasi JIMUN', 'Google dan verifikasi dua langkah');

        return $this->response($login['tokens']);
    }

    private function clientId(): string
    {
        $clientId = config('services.google.client_id');
        abort_unless(is_string($clientId) && filled($clientId), 503, 'Google belum dikonfigurasi di server JIMUN.');

        return $clientId;
    }

    private function cacheKey(string $type, string $secret): string
    {
        return 'auth:mobile:google:'.$type.':'.hash('sha256', $secret);
    }

    /** @param array<string, mixed> $data */
    private function response(array $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'no-store');
    }
}
