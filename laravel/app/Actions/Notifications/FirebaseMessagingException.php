<?php

namespace App\Actions\Notifications;

use RuntimeException;

class FirebaseMessagingException extends RuntimeException
{
    public function __construct(string $reason, public readonly ?int $firebaseStatus = null)
    {
        parent::__construct($reason);
    }

    /** @return array{firebase_http_status: int|null} */
    public function context(): array
    {
        return ['firebase_http_status' => $this->firebaseStatus];
    }
}
