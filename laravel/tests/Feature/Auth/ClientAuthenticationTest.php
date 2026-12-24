<?php

use App\Actions\Auth\MobileTokens;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use App\Notifications\NewLogin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

test('React returns through Fortify and reads the Sanctum session', function () {
    config([
        'clients.web_url' => 'http://localhost:5174',
        'sanctum.stateful' => ['localhost:5174'],
        'cors.allowed_origins' => ['http://localhost:5174'],
    ]);

    $user = User::factory()->create();
    $this->get(route('auth.web.login'))->assertRedirect(route('login'));
    $this->post(route('login'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('auth.web.login'));

    $this->get(route('auth.web.login'), [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create(route('auth.web.login'))),
    ])
        ->assertStatus(409)->assertHeader('X-Inertia-Location', 'http://localhost:5174');

    $this->getJson('/api/v1/user', ['Origin' => 'http://localhost:5174'])
        ->assertOk()
        ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5174')
        ->assertHeader('Access-Control-Allow-Credentials', 'true')
        ->assertExactJson(['data' => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'email_verified_at' => $user->email_verified_at->toIso8601String(),
            'avatar' => null,
            'phone' => null,
        ]]);
});

test('Expo consumes an approved code once and rotates and revokes its own credentials', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();
    $verifier = str_repeat('x', 64);
    $challenge = 'fOEAlx9k5wAej-WlGXPs3-HO1Cvv5-6NX9YhlQa1OTw';

    $this->get(route('auth.mobile.login', ['code_challenge' => $challenge]))
        ->assertRedirect(route('auth.mobile.authorize'));
    $this->get(route('auth.mobile.authorize'))->assertRedirect(route('login'));

    $this->post(route('login'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('two-factor.login'));
    $this->assertGuest();
    $this->post(route('two-factor.login'), ['recovery_code' => 'recovery-code-1'])->assertRedirect();

    $this->get(route('auth.mobile.authorize'))->assertInertia(fn (Assert $page) => $page
        ->component('auth/mobile-authorize')
        ->where('canAuthorize', true)
        ->where('callbackUrl', null)
    );

    $response = $this->post(route('auth.mobile.approve'))->assertRedirect(route('auth.mobile.authorize'));
    $callback = session('mobile.callback');
    expect($callback)->toStartWith('jimunexpo://auth/callback?code=');
    $response->assertSessionHas('mobile.callback');
    $code = substr($callback, strlen('jimunexpo://auth/callback?code='));
    $this->post(route('logout'))->assertRedirect();
    Auth::forgetGuards();

    $exchange = route('api.v1.mobile.exchange');
    $this->postJson($exchange, ['code' => $code, 'code_verifier' => str_repeat('y', 64)])->assertUnauthorized();
    $tokens = $this->postJson($exchange, ['code' => $code, 'code_verifier' => $verifier])
        ->assertOk()->assertJsonPath('expires_in', 900)->json();
    $this->postJson($exchange, ['code' => $code, 'code_verifier' => $verifier])->assertUnauthorized();

    $headers = ['Authorization' => 'Bearer '.$tokens['access_token']];
    $this->getJson('/api/v1/user', $headers)->assertOk()->assertJsonPath('data.id', $user->id);
    Auth::forgetGuards();

    $this->travel(16)->minutes();
    $this->getJson('/api/v1/user', $headers)->assertUnauthorized();
    Auth::forgetGuards();

    $refresh = route('api.v1.mobile.refresh');
    $refreshed = $this->postJson($refresh, ['refresh_token' => $tokens['refresh_token']])->assertOk()->json();
    expect($refreshed['refresh_token'])->not->toBe($tokens['refresh_token']);
    expect($refreshed['refresh_expires_at'])->toBe($tokens['refresh_expires_at']);

    $this->postJson($refresh, ['refresh_token' => $tokens['refresh_token']])->assertUnauthorized();
    $headers = ['Authorization' => 'Bearer '.$refreshed['access_token']];
    $this->getJson('/api/v1/user', $headers)->assertOk();
    Auth::forgetGuards();

    $this->postJson(route('api.v1.mobile.logout'), ['refresh_token' => $refreshed['refresh_token']])->assertNoContent();
    $this->getJson('/api/v1/user', $headers)->assertUnauthorized();
    $this->postJson($refresh, ['refresh_token' => $refreshed['refresh_token']])->assertUnauthorized();
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
    $this->assertDatabaseCount('personal_access_tokens', 0);
    Notification::assertSentTo($user, NewLogin::class, fn (NewLogin $notification) => $notification->source === 'Aplikasi JIMUN'
        && $notification->method === 'Otorisasi melalui browser');
    Notification::assertSentTo($user, NewLogin::class, fn (NewLogin $notification) => $notification->source === 'Web'
        && $notification->method === 'Verifikasi dua langkah');
    Notification::assertCount(2);
});

test('Expo cannot exchange an expired login code', function () {
    $user = User::factory()->create();
    $verifier = str_repeat('x', 64);
    $code = app(MobileTokens::class)->issueLoginCode(
        $user,
        'fOEAlx9k5wAej-WlGXPs3-HO1Cvv5-6NX9YhlQa1OTw',
    );

    $this->travel(3)->minutes();
    $this->postJson(route('api.v1.mobile.exchange'), ['code' => $code, 'code_verifier' => $verifier])
        ->assertUnauthorized();
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
});
