<?php

namespace App\Actions\Auth;

use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Contracts\HasAbilities;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * @phpstan-type Tokens array{token_type: string, access_token: string, expires_in: int, refresh_token: string, refresh_expires_at: string}
 */
class MobileTokens
{
    public function activeSession(int $userId, ?HasAbilities $accessToken): ?Builder
    {
        if (! $accessToken instanceof PersonalAccessToken) {
            return null;
        }

        return DB::table('mobile_auth_sessions')
            ->where('access_token_id', $accessToken->getKey())
            ->where('user_id', $userId)
            ->where('expires_at', '>', now());
    }

    public function issueLoginCode(User $user, string $challenge): string
    {
        $code = Str::random(64);

        DB::table('mobile_login_codes')->insert([
            'user_id' => $user->id,
            'code_hash' => hash('sha256', $code),
            'code_challenge' => $challenge,
            'expires_at' => now()->addMinutes(2),
        ]);

        return $code;
    }

    /** @return array{user: User, tokens: Tokens}|null */
    public function exchange(string $code, string $verifier): ?array
    {
        return DB::transaction(function () use ($code, $verifier): ?array {
            $grant = DB::table('mobile_login_codes')
                ->where('code_hash', hash('sha256', $code))
                ->where('expires_at', '>', now())
                ->lockForUpdate()
                ->first();

            $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

            if (! $grant || ! hash_equals($grant->code_challenge, $challenge)) {
                return null;
            }

            $user = User::query()->whereKey($grant->user_id)->firstOrFail();
            DB::table('mobile_login_codes')->where('id', $grant->id)->delete();

            return ['user' => $user, 'tokens' => $this->issue($user)];
        }, 3);
    }

    /** @return Tokens */
    public function issue(User $user): array
    {
        return DB::transaction(function () use ($user): array {
            $user->setRelation('identity', $user->identity()->firstOrCreate());

            return $this->rotate($user, null, null, now()->addDays(config('clients.mobile_session_days')));
        }, 3);
    }

    /** @return Tokens|null */
    public function refresh(string $refreshToken): ?array
    {
        return DB::transaction(function () use ($refreshToken): ?array {
            $session = DB::table('mobile_auth_sessions')
                ->where('refresh_token_hash', hash('sha256', $refreshToken))
                ->where('expires_at', '>', now())
                ->lockForUpdate()
                ->first();

            if (! $session) {
                return null;
            }

            return $this->rotate(
                User::query()->whereKey($session->user_id)->firstOrFail(),
                $session->id,
                $session->access_token_id,
                Carbon::parse($session->expires_at),
            );
        }, 3);
    }

    public function revoke(string $refreshToken): void
    {
        DB::transaction(function () use ($refreshToken): void {
            $session = DB::table('mobile_auth_sessions')
                ->where('refresh_token_hash', hash('sha256', $refreshToken))
                ->lockForUpdate()
                ->first();

            if ($session) {
                DB::table('mobile_auth_sessions')->where('id', $session->id)->delete();
                if ($session->access_token_id !== null) {
                    PersonalAccessToken::destroy($session->access_token_id);
                }
            }
        }, 3);
    }

    /** @return Tokens */
    private function rotate(User $user, ?int $sessionId, ?int $previousTokenId, CarbonInterface $expiresAt): array
    {
        $now = now();
        $accessExpiresAt = $now->copy()->addMinutes(config('clients.mobile_access_minutes'))->min($expiresAt);
        $access = $user->createToken('JIMUN Expo', expiresAt: $accessExpiresAt);
        $refresh = Str::random(64);

        $credentials = [
            'access_token_id' => $access->accessToken->getKey(),
            'refresh_token_hash' => hash('sha256', $refresh),
        ];

        if ($sessionId === null) {
            DB::table('mobile_auth_sessions')->insert($credentials + [
                'user_id' => $user->id,
                'expires_at' => $expiresAt,
            ]);
        } else {
            DB::table('mobile_auth_sessions')->where('id', $sessionId)->update($credentials);
        }

        if ($previousTokenId !== null) {
            PersonalAccessToken::destroy($previousTokenId);
        }

        return [
            'token_type' => 'Bearer',
            'access_token' => $access->plainTextToken,
            'expires_in' => (int) $now->diffInSeconds($accessExpiresAt),
            'refresh_token' => $refresh,
            'refresh_expires_at' => $expiresAt->toIso8601String(),
        ];
    }
}
