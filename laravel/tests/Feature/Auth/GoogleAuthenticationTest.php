<?php

use App\Enums\UserRole;
use App\Models\User;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;

beforeEach(function () {
    config([
        'services.google.client_id' => 'test-client-id',
        'services.google.client_secret' => 'test-client-secret',
    ]);
});

test('Google redirect starts a stateful OAuth flow with PKCE', function () {
    $response = $this->get(route('auth.google.redirect'))->assertRedirect();
    $url = $response->headers->get('Location');
    parse_str(parse_url($url, PHP_URL_QUERY), $parameters);

    expect(parse_url($url, PHP_URL_HOST))->toBe('accounts.google.com');
    expect($parameters)->toMatchArray([
        'client_id' => 'test-client-id',
        'code_challenge_method' => 'S256',
        'state' => session('state'),
    ]);
    expect($parameters['code_challenge'])->not->toBeEmpty();
});

test('Google callback rejects a state from a different session', function () {
    $this->withSession(['state' => 'original-state'])
        ->get(route('auth.google.callback', ['state' => 'mismatch', 'code' => 'code']))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('google');

    $this->assertGuest();
});

test('Google provisions a new verified Gmail account with a team and subscriber role', function () {
    Socialite::fake('google', GoogleUser::fake(['email' => 'person@gmail.com', 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect();

    $user = User::whereEmail('person@gmail.com')->firstOrFail();
    $this->assertAuthenticatedAs($user);
    expect($user->google_id)->toBe('123456789');
    expect($user->hasVerifiedEmail())->toBeTrue();
    expect($user->currentTeam)->not->toBeNull();
    expect($user->hasRole(UserRole::Subscriber->value))->toBeTrue();
});

test('Google does not link an existing account based on email alone', function () {
    $user = User::factory()->create();
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('google');

    $this->assertGuest();
    expect($user->fresh()->google_id)->toBeNull();
});

test('Google links a matching account after the signed-in user confirms their password', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->post(route('auth.google.link'))->assertRedirect(route('password.confirm'));

    $this->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('auth.google.link'))
        ->assertRedirect();

    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));
    $this->get(route('auth.google.callback', ['state' => session('state'), 'code' => 'code']))
        ->assertRedirect(route('security.edit'));
    expect($user->fresh()->google_id)->toBe('123456789');
});

test('a linked Google account still requires its Fortify two-factor challenge', function () {
    $user = User::factory()->withTwoFactor()->create(['google_id' => '123456789']);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('two-factor.login'))
        ->assertSessionHas('login.id', $user->id);

    $this->assertGuest();
    $this->post(route('two-factor.login'), ['recovery_code' => 'recovery-code-1'])->assertRedirect();
    $this->assertAuthenticatedAs($user);
});
