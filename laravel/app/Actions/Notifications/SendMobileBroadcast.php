<?php

namespace App\Actions\Notifications;

use App\Jobs\SendMobilePushNotification;
use Illuminate\Support\Facades\DB;

class SendMobileBroadcast
{
    /** @return array{processed: int, errors: list<string>} */
    public function handle(string $title, string $body, string $event): array
    {
        $processed = 0;
        $errors = [];
        $sessions = DB::table('mobile_auth_sessions')
            ->select('id')
            ->where('expires_at', '>', now())
            ->whereNotNull('access_token_id')
            ->whereNotNull('fcm_token')
            ->lazyById();

        foreach ($sessions as $session) {
            $processed++;

            try {
                SendMobilePushNotification::dispatchSync($session->id, $title, $body, $event);
            } catch (FirebaseMessagingException $exception) {
                $errors[] = $exception->getMessage();
            }
        }

        return ['processed' => $processed, 'errors' => $errors];
    }
}
