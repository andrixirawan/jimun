<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class NewLogin extends Notification
{
    public function __construct(
        public readonly string $reference,
        public readonly string $occurredAt,
        public readonly string $source,
        public readonly string $method,
        public readonly string $platform,
        public readonly string $ipAddress,
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Login baru ke JIMUN')
            ->greeting('Login baru ke akun Anda')
            ->line('Waktu login: '.$this->occurredAt)
            ->line('Sumber: '.$this->source)
            ->line('Metode: '.$this->method)
            ->line('Perangkat: '.$this->platform)
            ->line('Alamat IP: '.$this->ipAddress)
            ->line('ID referensi: '.$this->reference)
            ->line('Jika Anda tidak mengenali aktivitas ini, segera tinjau keamanan akun Anda.');
    }
}
