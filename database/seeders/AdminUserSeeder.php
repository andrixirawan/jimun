<?php

namespace Database\Seeders;

use App\Actions\Teams\CreateTeam;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Spatie\Permission\Models\Role;

class AdminUserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(CreateTeam $createTeam): void
    {
        $password = config('app.seed_admin_password') ?? (app()->environment('local', 'testing') ? 'password' : null);

        if (! is_string($password) || $password === '') {
            throw new RuntimeException('Set SEED_ADMIN_PASSWORD before seeding the administrator account.');
        }

        $administrator = Role::firstOrCreate(['name' => UserRole::Administrator->value, 'guard_name' => 'web']);

        DB::transaction(function () use ($administrator, $createTeam, $password): void {
            $admin = User::query()->createOrFirst(
                ['email' => 'admin@gmail.com'],
                ['name' => 'Admin', 'password' => $password, 'email_verified_at' => now()],
            );

            if (! $admin->wasRecentlyCreated) {
                if (! $admin->hasRole(UserRole::Administrator)) {
                    throw new RuntimeException('The email admin@gmail.com is already used by an account without the Administrator role.');
                }

                return;
            }

            $admin->assignRole($administrator);
            $createTeam->handle($admin, $admin->name."'s Team", isPersonal: true);
        });
    }
}
