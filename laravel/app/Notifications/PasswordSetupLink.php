<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\ResetPassword;

class PasswordSetupLink extends ResetPassword
{
    protected function resetUrl($notifiable): string
    {
        return rtrim((string) config('app.url'), '/').route('security.password-setup.edit', ['token' => $this->token], absolute: false);
    }
}
