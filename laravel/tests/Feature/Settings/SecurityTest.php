<?php

use App\Models\User;
use App\Notifications\PasswordSetupLink;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;

test('security page is displayed', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);
    Features::passkeys([
        'confirmPassword' => true,
    ]);

    $user = User::factory()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->get(route('security.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/security')
            ->where('canManagePasskeys', true)
            ->where('passkeys', [])
            ->where('canManageTwoFactor', true)
            ->where('twoFactorEnabled', false),
        );
});

test('Google sign-in and password setup are visible before password confirmation', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    $user = User::factory()->create(['google_id' => 'google-subject']);
    config(['services.google.client_id' => 'test-client-id', 'services.google.client_secret' => 'test-client-secret']);

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $response = $this->actingAs($user)
        ->get(route('security.edit'));

    $response->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('settings/security')
        ->where('canLoginWithGoogle', true)
        ->where('googleLinked', true)
        ->where('canSetPassword', true)
        ->where('passwordConfirmed', false)
        ->missing('twoFactorEnabled')
        ->where('passkeys', []),
    );
});

test('sensitive settings still require confirmation before they can be managed', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('security.confirm'))
        ->assertRedirect(route('password.confirm'))
        ->assertSessionHas('url.intended', route('security.confirm'));
    $this->post(route('password.confirm.store'), ['password' => 'password'])
        ->assertRedirect(route('security.confirm'));
    $this->get(route('security.confirm'))->assertRedirect(route('security.edit'));
    $this->get(route('security.edit'))->assertInertia(fn (Assert $page) => $page
        ->where('passwordConfirmed', true),
    );
});

test('security page renders without two factor when feature is disabled', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    config(['fortify.features' => []]);

    $user = User::factory()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->get(route('security.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/security')
            ->where('canManagePasskeys', false)
            ->where('passkeys', [])
            ->where('canManageTwoFactor', false)
            ->missing('twoFactorEnabled')
            ->missing('requiresConfirmation'),
        );
});

test('password can be updated', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('security.edit'));

    expect(Hash::check('new-password', $user->refresh()->password))->toBeTrue();
});

test('correct password must be provided to update password', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'wrong-password',
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ]);

    $response
        ->assertSessionHasErrors('current_password')
        ->assertRedirect(route('security.edit'));
});

test('a Google user can set a password in settings using the link sent to their account email', function () {
    Notification::fake();
    $user = User::factory()->create(['google_id' => 'google-subject']);
    $other = User::factory()->create();

    $this->actingAs($user)->post(route('security.password-setup.store'), ['email' => $other->email])
        ->assertSessionHasNoErrors()->assertRedirect(route('security.edit'));

    Notification::assertNotSentTo($other, PasswordSetupLink::class);
    $link = Notification::sent($user, PasswordSetupLink::class)->sole()->toMail($user)->actionUrl;
    $settings = route('security.edit', ['set_password' => 1]);
    $this->get($link)->assertRedirect($settings)->assertHeader('Referrer-Policy', 'no-referrer');
    $this->get($settings)->assertInertia(fn (Assert $page) => $page->where('settingPassword', true));

    $this->put(route('security.password-setup.update'), [
        'email' => $other->email,
        'password' => 'new-password-from-settings',
        'password_confirmation' => 'new-password-from-settings',
    ])->assertSessionHasNoErrors()->assertRedirect(route('security.edit'));

    expect(Hash::check('new-password-from-settings', $user->refresh()->password))->toBeTrue();
    expect($user->google_id)->toBe('google-subject');
    expect($other->fresh()->password)->toBe($other->password);
    $this->get($link)->assertRedirect(route('security.edit'))->assertSessionHasErrors('password_setup');
});

test('a different signed-in account cannot use a password setup link', function () {
    Notification::fake();
    $user = User::factory()->create(['google_id' => 'google-subject']);
    $other = User::factory()->create();
    $this->actingAs($user)->post(route('security.password-setup.store'))->assertRedirect(route('security.edit'));
    $link = Notification::sent($user, PasswordSetupLink::class)->sole()->toMail($user)->actionUrl;

    $this->actingAs($other)->get($link)
        ->assertRedirect(route('security.edit'))->assertSessionHasErrors('password_setup');

    $this->get(route('security.edit', ['set_password' => 1]))->assertInertia(fn (Assert $page) => $page
        ->where('settingPassword', false),
    );
});

test('a signed-in account cannot set a password without opening its emailed link', function () {
    $user = User::factory()->create(['google_id' => 'google-subject']);

    $this->actingAs($user)->put(route('security.password-setup.update'), [
        'password' => 'new-password-from-settings',
        'password_confirmation' => 'new-password-from-settings',
    ])->assertRedirect(route('security.edit'))->assertSessionHasErrors('password_setup');

    expect($user->fresh()->password)->toBe($user->password);
});
