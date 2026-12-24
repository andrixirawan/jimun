<?php

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\NewLogin;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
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
    $disk = Storage::fake('public');
    $avatar = 'https://lh3.googleusercontent.com/test-avatar';
    Http::preventStrayRequests();
    Http::fake([$avatar => Http::response(UploadedFile::fake()->image('google.jpg')->getContent())]);
    Socialite::fake('google', GoogleUser::fake(['email' => 'person@gmail.com', 'email_verified' => true, 'avatar' => $avatar]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect();

    $user = User::whereEmail('person@gmail.com')->firstOrFail();
    $this->assertAuthenticatedAs($user);
    expect($user->google_id)->toBe('123456789');
    expect($user->hasVerifiedEmail())->toBeTrue();
    expect($user->currentTeam)->not->toBeNull();
    expect($user->hasRole(UserRole::Subscriber->value))->toBeTrue();
    $disk->assertExists($user->identity()->sole()->avatar_path);
    Http::assertSentCount(1);
});

test('Google login preserves an avatar already saved on the account', function () {
    $user = User::factory()->create(['google_id' => '123456789']);
    $user->identity()->create(['avatar_path' => 'avatars/aa/bb/custom.webp']);
    $avatar = 'https://lh3.googleusercontent.com/test-avatar';
    Http::preventStrayRequests();
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true, 'avatar' => $avatar]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect();

    Http::assertNothingSent();
    expect($user->identity()->sole()->avatar_path)->toBe('avatars/aa/bb/custom.webp');
});

test('a Google login queues its email for a separate worker on sync hosting', function () {
    config(['mail.default' => 'array', 'queue.default' => 'sync']);
    $user = User::factory()->create(['email' => 'person@gmail.com', 'google_id' => '123456789']);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect();

    $transport = Mail::mailer('array')->getSymfonyTransport();
    expect($transport->messages())->toBeEmpty();
    $this->assertDatabaseHas('jobs', ['queue' => NewLogin::QUEUE, 'attempts' => 0]);

    expect(Artisan::call('queue:work', [
        'connection' => 'database',
        '--queue' => NewLogin::QUEUE,
        '--once' => true,
    ]))->toBe(0);

    $message = $transport->messages()->sole()->getOriginalMessage();
    expect($message->getSubject())->toBe('Login baru ke JIMUN');
    expect($message->getTo()[0]->getAddress())->toBe($user->email);
    $this->assertDatabaseCount('jobs', 0);
});

test('Google automatically links a verified account using an email Google manages', function (string $email, array $profile) {
    $user = User::factory()->create(['email' => $email]);
    Socialite::fake('google', GoogleUser::fake($profile));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect();

    $this->assertAuthenticatedAs($user);
    $this->assertDatabaseCount('users', 1);
    expect($user->fresh()->google_id)->toBe('123456789');
    expect($user->fresh()->password)->toBe($user->password);
})->with([
    'Gmail with a case difference' => ['Person@gmail.com', ['email' => 'person@gmail.com', 'email_verified' => true]],
    'Google Workspace' => ['person@example.com', ['email' => 'person@example.com', 'email_verified' => true, 'hd' => 'example.com']],
]);

test('Google does not automatically link an email hosted by another provider', function () {
    $user = User::factory()->create(['email' => 'person@example.com']);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('google');

    $this->assertGuest();
    expect($user->fresh()->google_id)->toBeNull();
});

test('Google does not automatically link an unverified JIMUN account', function () {
    $user = User::factory()->unverified()->create(['email' => 'person@gmail.com']);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('google');

    $this->assertGuest();
    expect($user->fresh()->google_id)->toBeNull();
});

test('Google does not replace a different Google subject on an existing account', function () {
    $user = User::factory()->create(['email' => 'person@gmail.com', 'google_id' => 'other-subject']);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('google');

    $this->assertGuest();
    expect($user->fresh()->google_id)->toBe('other-subject');
});

test('an account created through Google can add a password through its email', function () {
    Notification::fake();
    $email = 'person@gmail.com';
    Socialite::fake('google', GoogleUser::fake(['email' => $email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect();
    $user = User::whereEmail($email)->firstOrFail();
    $this->post(route('logout'))->assertRedirect();
    $this->post(route('password.email'), ['email' => $email])->assertRedirect();

    Notification::assertSentTo($user, ResetPassword::class);
    $token = Notification::sent($user, ResetPassword::class)->sole()->token;
    $this->post(route('password.update'), [
        'token' => $token,
        'email' => $email,
        'password' => 'new-password-for-email-login',
        'password_confirmation' => 'new-password-for-email-login',
    ])->assertSessionHasNoErrors()->assertRedirect(route('login'));
    $this->post(route('login.store'), [
        'email' => $email,
        'password' => 'new-password-for-email-login',
    ])->assertRedirect();

    $this->assertAuthenticatedAs($user);
    $this->assertDatabaseCount('users', 1);
    expect($user->fresh()->google_id)->toBe('123456789');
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
    $disk = Storage::fake('public');
    $avatar = 'https://lh3.googleusercontent.com/test-avatar';
    Http::preventStrayRequests();
    Http::fake([$avatar => Http::response(UploadedFile::fake()->image('google.jpg')->getContent())]);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true, 'avatar' => $avatar]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('two-factor.login'))
        ->assertSessionHas('login.id', $user->id);

    $this->assertGuest();
    Http::assertNothingSent();
    $this->post(route('two-factor.login'), ['recovery_code' => 'recovery-code-1'])->assertRedirect();
    $this->assertAuthenticatedAs($user);
    $disk->assertExists($user->identity()->sole()->avatar_path);
});

test('an automatically linked account still requires its Fortify two-factor challenge', function () {
    $user = User::factory()->withTwoFactor()->create(['email' => 'person@gmail.com']);
    Socialite::fake('google', GoogleUser::fake(['email' => $user->email, 'email_verified' => true]));

    $this->withSession(['state' => 'oauth-state'])
        ->get(route('auth.google.callback', ['state' => 'oauth-state', 'code' => 'code']))
        ->assertRedirect(route('two-factor.login'))
        ->assertSessionHas('login.id', $user->id);

    $this->assertGuest();
    $this->post(route('two-factor.login'), ['recovery_code' => 'recovery-code-1'])->assertRedirect();
    $this->assertAuthenticatedAs($user);
    expect($user->fresh()->google_id)->toBe('123456789');
});
