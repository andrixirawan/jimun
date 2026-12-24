<?php

namespace App\Listeners;

use App\Actions\Users\ProfileAvatar;
use App\Models\User;
use Illuminate\Auth\Events\Login;

class PrepareUserIdentity
{
    public function __construct(private ProfileAvatar $avatars) {}

    public function handle(Login $event): void
    {
        if (! $event->user instanceof User) {
            return;
        }

        $user = $event->user;
        $user->setRelation('identity', $user->identity()->firstOrCreate());

        if ($event->guard !== 'web' || ! request()->hasSession()) {
            return;
        }

        $google = request()->session()->pull('google.login_avatar');
        if (is_array($google) && ($google['user_id'] ?? null) === $user->id
            && ($google['expires_at'] ?? 0) >= time() && is_string($google['url'] ?? null)) {
            $this->avatars->importGoogle($user, $google['url']);
            $user->unsetRelation('identity');
        }
    }
}
