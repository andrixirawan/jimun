<?php

use App\Actions\Auth\MobileTokens;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('a mobile user can update their own name without resetting verification', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $token = app(MobileTokens::class)->issue($user)['access_token'];

    $this->withToken($token)->patchJson('/api/v1/user', [
        'name' => '  Nama Baru  ',
        'id' => $other->id,
        'email_verified_at' => null,
    ])->assertOk()
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.name', 'Nama Baru')
        ->assertJsonPath('data.email', $user->email);

    expect($user->fresh()->name)->toBe('Nama Baru')
        ->and($user->fresh()->email_verified_at?->toIso8601String())->toBe($user->email_verified_at?->toIso8601String())
        ->and($other->fresh()->name)->toBe($other->name);
});

test('the mobile profile saves account fields and a replacement photo through multipart', function () {
    $disk = Storage::fake('public');
    $user = User::factory()->create();
    $token = app(MobileTokens::class)->issue($user)['access_token'];
    $old = 'avatars/aa/aa/'.str_repeat('a', 64).'.webp';
    $disk->put($old, 'old photo');
    $user->identity()->update(['avatar_path' => $old]);

    $response = $this->withToken($token)->post('/api/v1/user', [
        '_method' => 'PATCH',
        'name' => 'Nama Baru',
        'email' => 'New@example.com',
        'phone' => '+62 812-3456-7890',
        'avatar' => UploadedFile::fake()->image('new.jpg'),
    ], ['Accept' => 'application/json'])->assertOk()
        ->assertJsonPath('data.name', 'Nama Baru')
        ->assertJsonPath('data.email', 'new@example.com')
        ->assertJsonPath('data.email_verified_at', null)
        ->assertJsonPath('data.phone', '+62 812-3456-7890');

    $identity = $user->identity()->sole();
    $response->assertJsonPath('data.avatar', $disk->url($identity->avatar_path));
    expect($user->fresh()->email)->toBe('new@example.com');
    expect($user->fresh()->email_verified_at)->toBeNull();
    $disk->assertExists($identity->avatar_path);
    $disk->assertMissing($old);

    $this->patchJson('/api/v1/user', ['phone' => null])->assertOk()->assertJsonPath('data.phone', null);
    expect($user->identity()->sole()->avatar_path)->toBe($identity->avatar_path);
});

test('an email owned by another account cannot be saved from mobile', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $token = app(MobileTokens::class)->issue($user)['access_token'];

    $this->withToken($token)->patchJson('/api/v1/user', ['email' => strtoupper($other->email), 'phone' => '+62812'])
        ->assertUnprocessable()->assertJsonValidationErrors('email');

    expect($user->fresh()->email)->toBe($user->email);
    expect($user->identity()->sole()->phone)->toBeNull();
});

test('updating a name requires authentication', function () {
    $this->patchJson('/api/v1/user', ['name' => 'Nama Baru'])->assertUnauthorized();
});

test('updating a name rejects invalid values', function (mixed $name) {
    $user = User::factory()->create();
    $token = app(MobileTokens::class)->issue($user)['access_token'];

    $this->withToken($token)->patchJson('/api/v1/user', ['name' => $name])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('name');

    expect($user->fresh()->name)->toBe($user->name);
})->with(['blank' => '   ', 'too long' => str_repeat('a', 256), 'non-text' => 5]);
