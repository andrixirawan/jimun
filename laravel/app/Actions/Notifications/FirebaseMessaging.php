<?php

namespace App\Actions\Notifications;

use Google\Auth\Credentials\ServiceAccountCredentials;
use Google\Auth\HttpHandler\HttpHandlerFactory;
use GuzzleHttp\Client;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

class FirebaseMessaging
{
    /** Returns false when Firebase reports that the device token is no longer registered. */
    public function send(string $token, string $title, string $body, string $event): bool
    {
        $path = config('services.firebase.credentials');

        if (! is_string($path) || ! is_readable($path)) {
            throw new RuntimeException('The Firebase service account file is missing or unreadable.');
        }

        $credentials = json_decode((string) file_get_contents($path), true);
        $projectId = $credentials['project_id'] ?? null;
        $keyId = $credentials['private_key_id'] ?? null;

        if (($credentials['type'] ?? null) !== 'service_account' || ! is_string($projectId) || ! is_string($keyId)) {
            throw new RuntimeException('Invalid Firebase service account configuration.');
        }

        $accessToken = Cache::remember("firebase:access-token:{$keyId}", now()->addMinutes(50), function () use ($credentials): string {
            try {
                $serviceAccount = new ServiceAccountCredentials(
                    'https://www.googleapis.com/auth/firebase.messaging',
                    $credentials,
                );
                $handler = HttpHandlerFactory::build(new Client(['connect_timeout' => 3, 'timeout' => 8]));
                $token = $serviceAccount->fetchAuthToken($handler)['access_token'] ?? null;
            } catch (Throwable) {
                throw new RuntimeException('Firebase service account authentication failed.');
            }

            if (! is_string($token) || $token === '') {
                throw new RuntimeException('Google did not return a Firebase access token.');
            }

            return $token;
        });

        $response = Http::withToken($accessToken)
            ->connectTimeout(3)
            ->timeout(10)
            ->post('https://fcm.googleapis.com/v1/projects/'.rawurlencode($projectId).'/messages:send', [
                'message' => [
                    'token' => $token,
                    'notification' => ['title' => $title, 'body' => $body],
                    'data' => ['event' => $event],
                    'android' => [
                        'priority' => 'HIGH',
                        'ttl' => '300s',
                        'notification' => ['channel_id' => 'account-updates'],
                    ],
                ],
            ]);

        if ($response->successful()) {
            return true;
        }

        $errors = collect((array) $response->json('error.details'))
            ->where('@type', 'type.googleapis.com/google.firebase.fcm.v1.FcmError')
            ->pluck('errorCode');

        if ($errors->contains('UNREGISTERED')) {
            return false;
        }

        if ($response->unauthorized()) {
            Cache::forget("firebase:access-token:{$keyId}");
        }

        throw new RuntimeException("Firebase send failed with HTTP {$response->status()}.");
    }
}
