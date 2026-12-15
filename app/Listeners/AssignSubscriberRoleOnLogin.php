<?php

namespace App\Listeners;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

class AssignSubscriberRoleOnLogin
{
    public function handle(Login $event): void
    {
        $user = $event->user;

        if ($event->guard !== 'web' || ! $user instanceof User || $user->roles()->exists()) {
            return;
        }

        $subscriber = Role::firstOrCreate(['name' => UserRole::Subscriber->value, 'guard_name' => 'web']);

        DB::transaction(function () use ($user, $subscriber): void {
            $lockedUser = User::query()->whereKey($user->getKey())->lockForUpdate()->first();

            if ($lockedUser && ! $lockedUser->roles()->exists()) {
                $lockedUser->assignRole($subscriber);
            }
        });

        $user->unsetRelation('roles');
    }
}
