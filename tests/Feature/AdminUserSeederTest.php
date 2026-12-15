<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Hash;

test('the seeded administrator can log in with the administrator role', function () {
    $this->seed();

    $response = $this->post(route('login.store'), [
        'email' => 'admin@gmail.com',
        'password' => 'password',
    ]);

    $admin = User::where('email', 'admin@gmail.com')->firstOrFail();
    $this->assertAuthenticatedAs($admin);
    $response->assertRedirect(route('dashboard', ['current_team' => $admin->personalTeam()->slug]));
    $this->assertDatabaseHas('roles', ['name' => 'Subscriber', 'guard_name' => 'web']);
    expect($admin->name)->toBe('Admin');
    expect($admin->hasVerifiedEmail())->toBeTrue();
    expect($admin->getRoleNames()->all())->toBe(['Administrator']);
});

test('reseeding keeps the administrator password and personal team', function () {
    $this->seed();
    $admin = User::where('email', 'admin@gmail.com')->firstOrFail();
    $team = $admin->personalTeam();
    $admin->update(['password' => 'new-admin-password']);

    $this->seed();

    expect(Hash::check('new-admin-password', $admin->refresh()->password))->toBeTrue();
    expect($admin->personalTeam()->id)->toBe($team->id);
    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseCount('roles', 2);
    $this->assertDatabaseCount('teams', 1);
});

test('seeding does not promote an existing account with the administrator email', function () {
    $user = User::factory()->create(['email' => 'admin@gmail.com']);

    expect(fn () => $this->seed(DatabaseSeeder::class))
        ->toThrow(RuntimeException::class, 'The email admin@gmail.com is already used by an account without the Administrator role.');

    expect($user->getRoleNames()->all())->toBe([]);
});
