<?php

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\NewLogin;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

test('mobile registration creates an unverified account and returns tokens without a web session', function () {
    Notification::fake();

    $tokens = $this->postJson(route('api.v1.mobile.register'), [
        'name' => 'Ayu JIMUN',
        'email' => 'Ayu@example.com',
        'password' => 'JIMUN-test-password-42!',
        'password_confirmation' => 'JIMUN-test-password-42!',
    ])->assertCreated()->assertJsonStructure(['access_token', 'refresh_token'])->json();

    $user = User::whereEmail('ayu@example.com')->firstOrFail();
    $this->assertGuest('web');
    expect($user->hasVerifiedEmail())->toBeFalse();
    expect($user->hasRole(UserRole::Subscriber))->toBeTrue();
    Notification::assertSentTo($user, VerifyEmail::class);
    $this->getJson('/api/v1/user', ['Authorization' => 'Bearer '.$tokens['access_token']])
        ->assertOk()->assertJsonPath('data.id', $user->id);
});

test('mobile registration returns 422 for an existing email or a mismatched password', function (array $overrides, string $field) {
    Notification::fake();
    User::factory()->create(['email' => 'ayu@example.com']);

    $this->postJson(route('api.v1.mobile.register'), $overrides + [
        'name' => 'Ayu JIMUN',
        'email' => 'new@example.com',
        'password' => 'JIMUN-test-password-42!',
        'password_confirmation' => 'JIMUN-test-password-42!',
    ])->assertUnprocessable()->assertJsonValidationErrors($field);

    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
    Notification::assertNothingSent();
})->with([
    'existing email with uppercase' => [['email' => 'AYU@example.com'], 'email'],
    'mismatched confirmation' => [['password_confirmation' => 'another-password'], 'password'],
]);

test('mobile registration returns 404 when registration is disabled', function () {
    config(['fortify.features' => array_diff(config('fortify.features'), [Features::registration()])]);

    $this->postJson(route('api.v1.mobile.register'))->assertNotFound();
});

test('mobile password login issues a session and sends a login notification', function () {
    Notification::fake();
    $user = User::factory()->create();

    $tokens = $this->postJson(route('api.v1.mobile.login'), ['email' => $user->email, 'password' => 'password'])
        ->assertOk()->assertJsonStructure(['access_token', 'refresh_token'])->json();

    $this->assertGuest('web');
    $this->getJson('/api/v1/user', ['Authorization' => 'Bearer '.$tokens['access_token']])
        ->assertOk()->assertJsonPath('data.id', $user->id);
    Notification::assertSentTo($user, NewLogin::class, fn (NewLogin $notification) => $notification->method === 'Email');
});

test('mobile password login returns 401 for wrong credentials and 429 after repeated attempts', function () {
    Notification::fake();
    $user = User::factory()->create();
    $login = route('api.v1.mobile.login');

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $this->postJson($login, ['email' => $user->email, 'password' => 'incorrect'])
            ->assertUnauthorized()->assertJsonPath('message', 'Email atau kata sandi keliru.');
    }
    $this->postJson($login, ['email' => $user->email, 'password' => 'incorrect'])->assertTooManyRequests();

    $this->assertDatabaseCount('mobile_auth_sessions', 0);
    Notification::assertNothingSent();
});

test('mobile password login requires two-factor verification and consumes the successful ticket', function () {
    Notification::fake();
    $user = User::factory()->withTwoFactor()->create();

    $ticket = $this->postJson(route('api.v1.mobile.login'), ['email' => $user->email, 'password' => 'password'])
        ->assertOk()->assertJsonMissingPath('access_token')->json('two_factor_token');
    $this->assertDatabaseCount('mobile_auth_sessions', 0);
    Notification::assertNothingSent();

    $endpoint = route('api.v1.mobile.two-factor');
    $this->postJson($endpoint, ['two_factor_token' => $ticket, 'recovery_code' => 'wrong-code'])->assertUnprocessable();
    $this->postJson($endpoint, ['two_factor_token' => $ticket, 'recovery_code' => 'recovery-code-1'])
        ->assertOk()->assertJsonStructure(['access_token', 'refresh_token']);
    $this->postJson($endpoint, ['two_factor_token' => $ticket, 'recovery_code' => 'recovery-code-1'])->assertUnauthorized();

    expect($user->refresh()->recoveryCodes())->not->toContain('recovery-code-1');
    $this->assertDatabaseCount('mobile_auth_sessions', 1);
    Notification::assertSentTo($user, NewLogin::class, fn (NewLogin $notification) => $notification->method === 'Email dan verifikasi dua langkah');
});

test('mobile two-factor returns 401 after the password used to request the ticket changes', function () {
    $user = User::factory()->withTwoFactor()->create();
    $ticket = $this->postJson(route('api.v1.mobile.login'), ['email' => $user->email, 'password' => 'password'])
        ->assertOk()->json('two_factor_token');
    $user->update(['password' => 'new-password']);

    $this->postJson(route('api.v1.mobile.two-factor'), ['two_factor_token' => $ticket, 'recovery_code' => 'recovery-code-1'])
        ->assertUnauthorized();

    $this->assertDatabaseCount('mobile_auth_sessions', 0);
});

test('only an authenticated user can request a verification email and verified accounts receive no email', function () {
    Notification::fake();
    $user = User::factory()->unverified()->create();
    $headers = ['Authorization' => 'Bearer '.$user->createToken('android')->plainTextToken];
    $endpoint = route('api.v1.user.email.verification');

    $this->postJson($endpoint)->assertUnauthorized();
    $this->postJson($endpoint, [], $headers)->assertOk()->assertJsonPath('data.email_verified_at', null);
    $user->markEmailAsVerified();
    Auth::forgetGuards();
    $this->postJson($endpoint, [], $headers)->assertOk();

    Notification::assertSentToTimes($user, VerifyEmail::class, 1);
});
