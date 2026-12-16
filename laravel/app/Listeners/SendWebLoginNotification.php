<?php

namespace App\Listeners;

use App\Actions\Auth\SendLoginNotification;
use App\Models\User;
use Illuminate\Auth\Events\Login;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class SendWebLoginNotification
{
    public function __construct(
        private Request $request,
        private SendLoginNotification $notification,
    ) {}

    public function handle(Login $event): void
    {
        if ($event->guard !== 'web' || ! $event->user instanceof User || Auth::guard('web')->viaRemember()) {
            return;
        }

        $method = match ($this->request->route()?->getName()) {
            'login.store' => 'Kata sandi',
            'auth.google.callback' => 'Google',
            'passkey.login' => 'Passkey',
            'two-factor.login.store' => 'Verifikasi dua langkah',
            default => null,
        };

        if ($method !== null) {
            $this->notification->send($event->user, $this->request, 'Web', $method);
        }
    }
}
