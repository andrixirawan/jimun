<?php

use App\Actions\Auth\MobileTokens;
use App\Models\User;

test('a mobile user can update only their own name', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $token = app(MobileTokens::class)->issue($user)['access_token'];

    $this->withToken($token)->patchJson('/api/v1/user', [
        'name' => '  Nama Baru  ',
        'id' => $other->id,
        'email' => $other->email,
        'email_verified_at' => null,
    ])->assertOk()
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.name', 'Nama Baru')
        ->assertJsonPath('data.email', $user->email);

    expect($user->fresh()->name)->toBe('Nama Baru')
        ->and($user->fresh()->email_verified_at?->toIso8601String())->toBe($user->email_verified_at?->toIso8601String())
        ->and($other->fresh()->name)->toBe($other->name);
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
