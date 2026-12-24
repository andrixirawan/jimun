<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class DeleteProfileAvatar implements ShouldQueue
{
    use Queueable;

    public int $backoff = 300;

    public function __construct(public string $path) {}

    public function handle(): void
    {
        if (! Storage::disk('public')->delete($this->path)) {
            throw new RuntimeException('Could not delete an obsolete profile picture.');
        }
    }
}
