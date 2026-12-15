<?php

namespace App\Actions\Notifications;

use Google\Auth\Credentials\ServiceAccountCredentials;
use Google\Auth\HttpHandler\HttpHandlerFactory;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\ConnectException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

class FirebaseMessaging
{
    /**
     * Returns false when Firebase reports that the device token is no longer registered.
     *
     * @param  array<string, string>  $data
     */
    public function send(string $token, string $title, string $body, string $event, array $data = []): bool
    {
        $path = config('services.firebase.credentials');

        if (! is_string($path) || trim($path) === '') {
            throw new FirebaseMessagingException('FCM_CREDENTIALS_MISSING');
        }

        if (! is_file($path) || ! is_readable($path)) {
            throw new FirebaseMessagingException('FCM_CREDENTIALS_UNREADABLE');
        }

        $credentials = json_decode((string) file_get_contents($path), true);
        $projectId = $credentials['project_id'] ?? null;
        $keyId = $credentials['private_key_id'] ?? null;

        if (($credentials['type'] ?? null) !== 'service_account'
            || ! is_string($projectId) || $projectId === ''
            || ! is_string($keyId) || $keyId === ''
            || ! is_string($credentials['client_email'] ?? null)
            || ! is_string($credentials['private_key'] ?? null)) {
            throw new FirebaseMessagingException('FCM_CREDENTIALS_INVALID');
        }

        $accessToken = Cache::remember("firebase:access-token:{$keyId}", now()->addMinutes(50), function () use ($credentials): string {
            if (! class_exists(ServiceAccountCredentials::class)) {
                throw new FirebaseMessagingException('FCM_DEPENDENCY_MISSING');
            }

            try {
                $serviceAccount = new ServiceAccountCredentials(
                    'https://www.googleapis.com/auth/firebase.messaging',
                    $credentials,
                );
                $handler = HttpHandlerFactory::build(new Client(['connect_timeout' => 3, 'timeout' => 8]));
                $token = $serviceAccount->fetchAuthToken($handler)['access_token'] ?? null;
            } catch (ConnectException) {
                throw new FirebaseMessagingException('FCM_OAUTH_CONNECTION_FAILED');
            } catch (Throwable) {
                throw new FirebaseMessagingException('FCM_AUTH_FAILED');
            }

            if (! is_string($token) || $token === '') {
                throw new FirebaseMessagingException('FCM_AUTH_FAILED');
            }

            return $token;
        });

        try {
            $response = Http::withToken($accessToken)
                ->connectTimeout(3)
                ->timeout(10)
                ->post('https://fcm.googleapis.com/v1/projects/'.rawurlencode($projectId).'/messages:send', [
                    'message' => [
                        'token' => $token,
                        'notification' => ['title' => $title, 'body' => $body],
                        'data' => ['event' => $event] + $data,
                        'android' => [
                            'priority' => 'HIGH',
                            'ttl' => '300s',
                            'notification' => ['channel_id' => 'account-updates'],
                        ],
                    ],
                ]);
        } catch (ConnectionException) {
            throw new FirebaseMessagingException('FCM_CONNECTION_FAILED');
        }

        if ($response->successful() && is_string($response->json('name'))) {
            return true;
        }

        $details = collect((array) $response->json('error.details'));
        $error = $details->firstWhere('@type', 'type.googleapis.com/google.firebase.fcm.v1.FcmError')['errorCode'] ?? null;

        if ($error === 'UNREGISTERED') {
            return false;
        }

        if ($response->unauthorized()) {
            Cache::forget("firebase:access-token:{$keyId}");
        }

        $reason = $details->firstWhere('@type', 'type.googleapis.com/google.rpc.ErrorInfo')['reason'] ?? null;

        throw new FirebaseMessagingException(match (true) {
            $error === 'SENDER_ID_MISMATCH' => 'FCM_SENDER_ID_MISMATCH',
            $error === 'INVALID_ARGUMENT' => 'FCM_TOKEN_REJECTED',
            $reason === 'SERVICE_DISABLED' => 'FCM_API_DISABLED',
            $response->unauthorized() => 'FCM_AUTH_FAILED',
            $response->forbidden() => 'FCM_PERMISSION_DENIED',
            $response->tooManyRequests() => 'FCM_QUOTA_EXCEEDED',
            $response->serverError() => 'FCM_UNAVAILABLE',
            default => 'FCM_SEND_FAILED',
        }, $response->status());
    }
}
