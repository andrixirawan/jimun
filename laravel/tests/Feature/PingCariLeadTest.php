<?php

use App\Actions\Auth\MobileTokens;
use App\Jobs\SendMobilePushNotification;
use App\Models\User;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Http;

test('CariLeads keep-alive is due every six hours at the top of the hour in WIB', function () {
    $schedule = collect(app(Schedule::class)->events())
        ->sole(fn ($event) => str_contains($event->command ?? '', 'carilead:keep-alive'));

    foreach (range(0, 23) as $hour) {
        $this->travelTo(Carbon::create(2026, 12, 19, $hour, 0, 0, 'Asia/Jakarta'));
        expect($schedule->isDue(app()))->toBe(in_array($hour, [0, 6, 12, 18], true));

        $this->travel(1)->minute();
        expect($schedule->isDue(app()))->toBeFalse();
    }
});

test('a successful authenticated CariLeads ping broadcasts to registered mobile devices', function () {
    $url = 'https://carilead.example.test/api/v1/keep-alive';
    config([
        'services.carilead.keep_alive_url' => $url,
        'services.carilead.keep_alive_secret' => 'test-secret',
        'services.firebase.credentials' => '/private/firebase.json',
    ]);
    Http::preventStrayRequests();
    Http::fake([$url => Http::response(['ok' => true])]);
    Bus::fake([SendMobilePushNotification::class]);
    $session = app(MobileTokens::class)->issue(User::factory()->create());
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'active-device'])->assertNoContent();

    $this->artisan('carilead:keep-alive')->assertSuccessful();

    Http::assertSent(fn (Request $request) => $request->method() === 'GET'
        && $request->url() === $url
        && $request->hasHeader('Authorization', 'Bearer test-secret'));
    Bus::assertDispatchedSync(SendMobilePushNotification::class, fn (SendMobilePushNotification $job) => $job->event === 'carilead.keep_alive'
        && $job->title === 'CariLeads Keep-Alive');
});

test('a failed CariLeads ping does not broadcast', function (int $status, mixed $ok) {
    $url = 'https://carilead.example.test/api/v1/keep-alive';
    config([
        'services.carilead.keep_alive_url' => $url,
        'services.carilead.keep_alive_secret' => 'test-secret',
        'services.firebase.credentials' => '/private/firebase.json',
    ]);
    Http::preventStrayRequests();
    Http::fake([$url => Http::response(['ok' => $ok], $status)]);
    Bus::fake([SendMobilePushNotification::class]);
    $session = app(MobileTokens::class)->issue(User::factory()->create());
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'active-device'])->assertNoContent();

    $this->artisan('carilead:keep-alive')
        ->expectsOutput("CariLeads keep-alive failed (HTTP {$status}).")
        ->assertFailed();

    Http::assertSentCount(1);
    Bus::assertNothingDispatched();
})->with([
    'database unavailable' => [503, false],
    'success status without boolean confirmation' => [200, 'true'],
]);

test('missing CariLeads credentials fail before any HTTP request', function () {
    config([
        'services.carilead.keep_alive_url' => 'https://carilead.example.test/api/v1/keep-alive',
        'services.carilead.keep_alive_secret' => null,
    ]);
    Http::preventStrayRequests();

    $this->artisan('carilead:keep-alive')
        ->expectsOutput('CariLeads requires a valid HTTPS keep-alive URL and secret.')
        ->assertFailed();

    Http::assertNothingSent();
});
