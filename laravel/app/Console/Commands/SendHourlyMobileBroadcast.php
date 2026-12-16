<?php

namespace App\Console\Commands;

use App\Actions\Notifications\FirebaseMessagingException;
use App\Jobs\SendMobilePushNotification;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('mobile:broadcast-hourly')]
#[Description('Send the hourly JIMUN broadcast to active mobile devices')]
class SendHourlyMobileBroadcast extends Command
{
    public const TIMEZONE = 'Asia/Jakarta';

    public function handle(): int
    {
        if (blank(config('services.firebase.credentials'))) {
            $this->error('FCM_CREDENTIALS is not configured.');

            return self::FAILURE;
        }

        $time = now(self::TIMEZONE);
        $body = 'Broadcast jam '.$time->format('g');
        $processed = 0;
        $failed = 0;
        $sessions = DB::table('mobile_auth_sessions')
            ->select('id')
            ->where('expires_at', '>', now())
            ->whereNotNull('access_token_id')
            ->whereNotNull('fcm_token')
            ->lazyById();

        foreach ($sessions as $session) {
            $processed++;

            try {
                SendMobilePushNotification::dispatchSync(
                    $session->id,
                    title: 'Broadcast JIMUN',
                    body: $body,
                    event: 'broadcast.hourly',
                );
            } catch (FirebaseMessagingException $exception) {
                $failed++;
                $this->warn($exception->getMessage());
            }
        }

        $this->info(sprintf(
            '[%s WIB] %s. Devices processed: %d. FCM errors: %d.',
            $time->format('Y-m-d H:i:s'),
            $body,
            $processed,
            $failed,
        ));

        return $failed === 0 ? self::SUCCESS : self::FAILURE;
    }
}
