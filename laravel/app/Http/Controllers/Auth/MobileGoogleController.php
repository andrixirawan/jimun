<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Auth\GoogleAccounts;
use App\Actions\Auth\GoogleIdTokens;
use App\Actions\Auth\MobileSignIn;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class MobileGoogleController extends Controller
{
    public function challenge(): JsonResponse
    {
        $clientId = $this->clientId();
        $nonce = bin2hex(random_bytes(32));
        Cache::put($this->cacheKey('nonce', $nonce), true, now()->addMinutes(5));

        return $this->response(['client_id' => $clientId, 'nonce' => $nonce]);
    }

    public function login(Request $request, GoogleIdTokens $google, GoogleAccounts $accounts, MobileSignIn $signIn): JsonResponse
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

        return $signIn->start($user, $request, $identity['subject'], $identity['picture'] ?? null);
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
