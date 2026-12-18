<?php

namespace App\Console\Commands;

use App\Actions\Notifications\SendMobileBroadcast;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('mobile:broadcast-hourly')]
#[Description('Send the hourly JIMUN broadcast to active mobile devices')]
class SendHourlyMobileBroadcast extends Command
{
    public const TIMEZONE = 'Asia/Jakarta';

    public function handle(SendMobileBroadcast $broadcast): int
    {
        if (blank(config('services.firebase.credentials'))) {
            $this->error('FCM_CREDENTIALS is not configured.');

            return self::FAILURE;
        }

        $time = now(self::TIMEZONE);
        $body = 'Broadcast jam '.$time->format('g');
        $result = $broadcast->handle('Broadcast JIMUN', $body, 'broadcast.hourly');

        foreach ($result['errors'] as $error) {
            $this->warn($error);
        }

        $this->info(sprintf(
            '[%s WIB] %s. Devices processed: %d. FCM errors: %d.',
            $time->format('Y-m-d H:i:s'),
            $body,
            $result['processed'],
            count($result['errors']),
        ));

        return $result['errors'] === [] ? self::SUCCESS : self::FAILURE;
    }
}
