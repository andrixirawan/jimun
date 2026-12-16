<?php

namespace App\Actions\Auth;

use App\Models\User;
use App\Notifications\NewLogin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class SendLoginNotification
{
    public function send(User $user, Request $request, string $source, string $method): void
    {
        $agent = $request->userAgent() ?? '';
        $platform = match (true) {
            str_contains($agent, 'Android') => 'Android',
            str_contains($agent, 'iPhone'), str_contains($agent, 'iPad') => 'iOS/iPadOS',
            str_contains($agent, 'Windows') => 'Windows',
            str_contains($agent, 'Macintosh') => 'macOS',
            str_contains($agent, 'Linux') => 'Linux',
            default => 'Tidak diketahui',
        };

        $notification = new NewLogin(
            reference: (string) Str::ulid(),
            occurredAt: now('Asia/Jakarta')->format('d-m-Y H:i:s').' WIB',
            source: $source,
            method: $method,
            platform: $platform,
            ipAddress: $request->ip() ?? 'Tidak diketahui',
        );

        defer(function () use ($user, $notification): void {
            try {
                $user->notify($notification);
            } catch (Throwable $exception) {
                Log::warning('Failed to send login email notification.', [
                    'user_id' => $user->id,
                    'reference' => $notification->reference,
                    'exception_type' => $exception::class,
                ]);
            }
        });
    }
}
