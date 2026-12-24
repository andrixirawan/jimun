<?php

namespace App\Actions\Auth;

use DomainException;
use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Http\Client\HttpClientException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use InvalidArgumentException;
use SensitiveParameter;
use UnexpectedValueException;

class GoogleIdTokens
{
    /** @return array{subject: string, email: string, name: string, hosted_domain: ?string, picture: ?string} */
    public function verify(#[SensitiveParameter] string $token, string $audience, string $nonce): array
    {
        try {
            $jwks = Cache::remember('auth.google.jwks', now()->addMinutes(5), fn () => Http::acceptJson()
                ->timeout(5)->get('https://www.googleapis.com/oauth2/v3/certs')->throw()->json());
        } catch (HttpClientException) {
            abort(503, 'Verifikasi Google sedang tidak tersedia. Coba lagi.');
        }

        abort_unless(is_array($jwks) && is_array($jwks['keys'] ?? null), 503, 'Verifikasi Google sedang tidak tersedia. Coba lagi.');

        try {
            $claims = JWT::decode($token, JWK::parseKeySet($jwks, 'RS256'));
        } catch (DomainException|InvalidArgumentException|UnexpectedValueException) {
            abort(401, 'Sesi Google tidak valid atau kedaluwarsa. Pilih akun lagi.');
        }

        abort_unless(
            in_array($claims->iss ?? null, ['https://accounts.google.com', 'accounts.google.com'], true)
            && ($claims->aud ?? null) === $audience
            && is_int($claims->exp ?? null)
            && is_string($claims->nonce ?? null) && hash_equals($nonce, $claims->nonce),
            401,
            'Sesi Google tidak valid atau kedaluwarsa. Pilih akun lagi.',
        );

        $subject = $claims->sub ?? null;
        $email = is_string($claims->email ?? null) ? Str::lower($claims->email) : '';
        abort_unless(
            is_string($subject) && filled($subject) && strlen($subject) <= 255
            && filter_var($email, FILTER_VALIDATE_EMAIL) && ($claims->email_verified ?? false) === true,
            422,
            'Pilih akun Google dengan email yang sudah terverifikasi.',
        );

        return [
            'subject' => $subject,
            'email' => $email,
            'name' => is_string($claims->name ?? null) ? $claims->name : '',
            'hosted_domain' => is_string($claims->hd ?? null) ? $claims->hd : null,
            'picture' => is_string($claims->picture ?? null) ? $claims->picture : null,
        ];
    }
}
