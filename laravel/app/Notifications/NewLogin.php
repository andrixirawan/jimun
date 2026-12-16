<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class NewLogin extends Notification implements ShouldQueue
{
    use Queueable;

    public const QUEUE = 'login-emails';

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [60, 180];

    public function __construct(
        public readonly string $reference,
        public readonly string $occurredAt,
        public readonly string $source,
        public readonly string $method,
        public readonly string $platform,
        public readonly string $ipAddress,
    ) {
        $this->onConnection('database')->onQueue(self::QUEUE)->afterCommit();
    }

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
