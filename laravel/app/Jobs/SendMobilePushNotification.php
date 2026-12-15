<?php

namespace App\Jobs;

use App\Actions\Notifications\FirebaseMessaging;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class SendMobilePushNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 30;

    /** @var list<int> */
    public array $backoff = [60, 180];

    public function __construct(
        public int $sessionId,
        public string $title,
        public string $body,
        public string $event,
    ) {
        if (config('queue.default') === 'sync') {
            $this->onConnection('deferred');
        }
    }

    public function handle(FirebaseMessaging $messaging): void
    {
        $session = DB::table('mobile_auth_sessions')
            ->where('id', $this->sessionId)
            ->where('expires_at', '>', now())
            ->whereNotNull('access_token_id');

        $token = $session->value('fcm_token');

        if (is_string($token) && ! $messaging->send($token, $this->title, $this->body, $this->event)) {
            $session->where('fcm_token_hash', hash('sha256', $token))
                ->update(['fcm_token' => null, 'fcm_token_hash' => null]);
        }
    }
}
