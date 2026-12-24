<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;

test('profile page is displayed', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('profile.edit'));

    $response->assertOk();
});

test('profile information can be updated', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
});

test('an existing account can save a phone and a resized WebP without changing its account record', function () {
    $disk = Storage::fake('public');
    $user = User::factory()->create()->refresh();

    $this->actingAs($user)
        ->post(route('profile.update', ['_method' => 'PATCH']), [
            'phone' => '+62 812-3456-7890',
            'avatar' => UploadedFile::fake()->image('original.png', 1024, 768),
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $identity = $user->identity()->sole();
    expect($identity->phone)->toBe('+62 812-3456-7890');
    expect($identity->avatar_path)->toMatch('~^avatars/[a-f0-9]{2}/[a-f0-9]{2}/[a-f0-9]{64}\.webp$~');
    expect(getimagesizefromstring($disk->get($identity->avatar_path)))
        ->toMatchArray([0 => 512, 1 => 384, 'mime' => 'image/webp']);
    expect($user->fresh()->getAttributes())->toBe($user->getAttributes());
});

test('replacing an avatar deletes the previous file and keeps the new file', function () {
    $disk = Storage::fake('public');
    $user = User::factory()->create();
    $previous = 'avatars/aa/aa/'.str_repeat('a', 64).'.webp';
    $disk->put($previous, 'old picture');
    $user->identity()->create(['avatar_path' => $previous]);

    $this->actingAs($user)
        ->post(route('profile.update', ['_method' => 'PATCH']), [
            'avatar' => UploadedFile::fake()->image('replacement.jpg'),
        ])
        ->assertSessionHasNoErrors();

    $disk->assertMissing($previous);
    $current = $user->identity()->sole()->avatar_path;
    $this->get('/storage/'.$current)->assertOk()->assertHeader('Content-Type', 'image/webp')
        ->assertHeader('Cache-Control', 'no-store, private')->assertStreamedContent($disk->get($current));
    $this->get('/storage/'.$previous)->assertNotFound();
    $this->assertDatabaseHas('jobs', ['queue' => 'avatar-cleanup']);

    $disk->put($previous, 'old picture left behind by a failed deletion');
    expect(Artisan::call('queue:work', [
        'connection' => 'database',
        '--queue' => 'avatar-cleanup',
        '--once' => true,
    ]))->toBe(0);
    $disk->assertMissing($previous);
});

test('a rejected upload leaves the current avatar available', function () {
    $disk = Storage::fake('public');
    $user = User::factory()->create();
    $previous = 'avatars/aa/bb/previous.webp';
    $disk->put($previous, 'current picture');
    $user->identity()->create(['avatar_path' => $previous]);

    $this->actingAs($user)->patch(route('profile.update'), [
        'avatar' => UploadedFile::fake()->create('invalid.txt', 1, 'text/plain'),
    ])->assertSessionHasErrors('avatar');

    $disk->assertExists($previous);
    expect($user->identity()->sole()->avatar_path)->toBe($previous);
});

test('email is stored in lowercase so the user can still log in', function () {
    $user = User::factory()->create();

    $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'Test@Example.com',
        ])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->email)->toBe('test@example.com');

    $this->post(route('logout'));

    $this->post(route('login.store'), [
        'email' => 'Test@Example.com',
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
});

test('email must be unique regardless of case', function () {
    User::factory()->create(['email' => 'taken@example.com']);

    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'Taken@Example.com',
        ]);

    $response
        ->assertSessionHasErrors('email')
        ->assertRedirect(route('profile.edit'));
});

test('email verification status is unchanged when the email address is unchanged', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => $user->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
});

test('user can delete their account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});

test('correct password must be provided to delete account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});
