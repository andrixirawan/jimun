<?php

namespace App\Console\Commands;

use App\Actions\Notifications\SendMobileBroadcast;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

#[Signature('carilead:keep-alive')]
#[Description('Ping the CariLeads database and broadcast a mobile notification on success')]
class PingCariLead extends Command
{
    public function handle(SendMobileBroadcast $broadcast): int
    {
        $url = config('services.carilead.keep_alive_url');
        $secret = config('services.carilead.keep_alive_secret');

        if (! is_string($url) || ! str_starts_with($url, 'https://') || ! filter_var($url, FILTER_VALIDATE_URL)
            || ! is_string($secret) || blank($secret)) {
            $this->error('CariLeads requires a valid HTTPS keep-alive URL and secret.');

            return self::FAILURE;
        }

        try {
            $response = Http::acceptJson()
                ->withToken($secret)
                ->connectTimeout(5)
                ->timeout(15)
                ->withoutRedirecting()
                ->get($url);
        } catch (ConnectionException) {
            $this->error('Could not connect to the CariLeads keep-alive endpoint.');

            return self::FAILURE;
        }

        if (! $response->ok() || $response->json('ok') !== true) {
            $this->error("CariLeads keep-alive failed (HTTP {$response->status()}).");

            return self::FAILURE;
        }

        $this->info('['.now('Asia/Jakarta')->format('Y-m-d H:i:s').' WIB] CariLeads keep-alive succeeded.');

        if (blank(config('services.firebase.credentials'))) {
            $this->error('FCM_CREDENTIALS is not configured.');

            return self::FAILURE;
        }

        $result = $broadcast->handle(
            title: 'CariLeads Keep-Alive',
            body: 'Keep-alive berhasil. Database CariLeads merespons.',
            event: 'carilead.keep_alive',
        );

        foreach ($result['errors'] as $error) {
            $this->warn($error);
        }

        $this->info(sprintf('Devices processed: %d. FCM errors: %d.', $result['processed'], count($result['errors'])));

        return $result['errors'] === [] ? self::SUCCESS : self::FAILURE;
    }
}
