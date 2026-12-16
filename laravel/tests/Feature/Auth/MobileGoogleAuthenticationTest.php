<?php

use App\Models\User;
use App\Notifications\NewLogin;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    config(['services.google.client_id' => 'jimun.apps.googleusercontent.com']);
    Http::preventStrayRequests();
});

function mobileGoogleCredential(string $nonce, array $claims = []): string
{
    static $privateKey;
    $privateKey ??= openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_RSA, 'private_key_bits' => 2048]);
    $details = openssl_pkey_get_details($privateKey);

    Http::fake(['https://www.googleapis.com/oauth2/v3/certs' => Http::response([
        'keys' => [[
            'kid' => 'test-key',
            'kty' => 'RSA',
            'alg' => 'RS256',
            'n' => JWT::urlsafeB64Encode($details['rsa']['n']),
            'e' => JWT::urlsafeB64Encode($details['rsa']['e']),
        ]],
    ])]);

    return JWT::encode($claims + [
        'iss' => 'https://accounts.google.com',
        'aud' => config('services.google.client_id'),
        'sub' => 'google-subject',
        'email' => 'person@gmail.com',
        'email_verified' => true,
        'name' => 'JIMUN User',
        'nonce' => $nonce,
        'exp' => time() + 300,
    ], $privateKey, 'RS256', 'test-key');
}

test('native Google sign-in links the existing verified account and issues a mobile session once', function () {
    Notification::fake();
    $user = User::factory()->create(['email' => 'person@gmail.com']);
    $nonce = $this->postJson(route('api.v1.mobile.google.challenge'))->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('client_id', 'jimun.apps.googleusercontent.com')->json('nonce');
    $input = ['nonce' => $nonce, 'id_token' => mobileGoogleCredential($nonce)];

    $tokens = $this->postJson(route('api.v1.mobile.google.login'), $input)
        ->assertOk()->assertJsonStructure(['access_token', 'refresh_token'])->json();
    $this->postJson(route('api.v1.mobile.google.login'), $input)->assertUnauthorized();

    $this->assertGuest();
    $this->getJson('/api/v1/user', ['Authorization' => 'Bearer '.$tokens['access_token']])
        ->assertOk()->assertJsonPath('data.id', $user->id);
    Auth::forgetGuards();

    expect($user->refresh()->google_id)->toBe('google-subject');
    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseCount('mobile_auth_sessions', 1);
    Notification::assertSentTo($user, NewLogin::class, fn (NewLogin $notification) => $notification->source === 'Aplikasi JIMUN'
        && $notification->method === 'Google');
    Notification::assertCount(1);
});

test('native Google sign-in rejects invalid Google claims', function (array $claims, int $status) {
    $nonce = $this->postJson(route('api.v1.mobile.google.challenge'))->assertOk()->json('nonce');

    $this->postJson(route('api.v1.mobile.google.login'), ['nonce' => $nonce, 'id_token' => mobileGoogleCredential($nonce, $claims)])
        ->assertStatus($status);

    $this->assertDatabaseCount('users', 0);
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
})->with([
    'wrong audience' => [['aud' => 'wrong.apps.googleusercontent.com'], 401],
    'wrong issuer' => [['iss' => 'https://example.org'], 401],
    'wrong nonce' => [['nonce' => 'another-nonce'], 401],
    'missing expiry' => [['exp' => null], 401],
    'unverified Google email' => [['email_verified' => false], 422],
]);

test('native Google sign-in cannot automatically link an unverified JIMUN email', function () {
    $user = User::factory()->unverified()->create(['email' => 'person@gmail.com']);
    $nonce = $this->postJson(route('api.v1.mobile.google.challenge'))->assertOk()->json('nonce');

    $this->postJson(route('api.v1.mobile.google.login'), ['nonce' => $nonce, 'id_token' => mobileGoogleCredential($nonce)])
        ->assertUnprocessable()->assertJsonValidationErrors(['google']);

    expect($user->refresh()->google_id)->toBeNull();
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
});

test('native Google sign-in requires two-factor verification before issuing a session', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create(['google_id' => 'google-subject']);
    $nonce = $this->postJson(route('api.v1.mobile.google.challenge'))->assertOk()->json('nonce');

    $ticket = $this->postJson(route('api.v1.mobile.google.login'), ['nonce' => $nonce, 'id_token' => mobileGoogleCredential($nonce)])
        ->assertOk()->assertJsonMissingPath('access_token')->json('two_factor_token');
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
    Notification::assertNothingSent();

    $endpoint = route('api.v1.mobile.google.two-factor');
    $this->postJson($endpoint, ['two_factor_token' => $ticket, 'recovery_code' => 'wrong-code'])->assertUnprocessable();
    $this->postJson($endpoint, ['two_factor_token' => $ticket, 'recovery_code' => 'recovery-code-1'])
        ->assertOk()->assertJsonStructure(['access_token', 'refresh_token']);
    $this->postJson($endpoint, ['two_factor_token' => $ticket, 'recovery_code' => 'recovery-code-1'])->assertUnauthorized();

    expect($user->refresh()->recoveryCodes())->not->toContain('recovery-code-1');
    $this->assertDatabaseCount('mobile_auth_sessions', 1);
    Notification::assertSentTo($user, NewLogin::class, fn (NewLogin $notification) => $notification->method === 'Google dan verifikasi dua langkah');
    Notification::assertCount(1);
});

test('native Google sign-in accepts a fresh credential for the same account after logout', function () {
    Notification::fake();
    $user = User::factory()->create(['google_id' => 'google-subject', 'email' => 'person@gmail.com']);
    $challenge = route('api.v1.mobile.google.challenge');
    $login = route('api.v1.mobile.google.login');
    $previousNonce = $this->postJson($challenge)->assertOk()->json('nonce');
    $previousCredential = mobileGoogleCredential($previousNonce);
    $session = $this->postJson($login, ['nonce' => $previousNonce, 'id_token' => $previousCredential])->assertOk()->json();

    $this->postJson(route('api.v1.mobile.logout'), ['refresh_token' => $session['refresh_token']])->assertNoContent();
    $this->getJson('/api/v1/user', ['Authorization' => 'Bearer '.$session['access_token']])->assertUnauthorized();

    $nonce = $this->postJson($challenge)->assertOk()->json('nonce');
    expect($nonce)->not->toBe($previousNonce);
    $this->postJson($login, ['nonce' => $nonce, 'id_token' => $previousCredential])->assertUnauthorized();
    $tokens = $this->postJson($login, ['nonce' => $nonce, 'id_token' => mobileGoogleCredential($nonce)])
        ->assertOk()->assertJsonStructure(['access_token', 'refresh_token'])->json();

    $this->getJson('/api/v1/user', ['Authorization' => 'Bearer '.$tokens['access_token']])
        ->assertOk()->assertJsonPath('data.id', $user->id);
    $this->assertDatabaseCount('mobile_auth_sessions', 1);
    $this->assertDatabaseCount('users', 1);
});
