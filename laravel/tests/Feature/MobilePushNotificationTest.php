<?php

use App\Actions\Auth\MobileTokens;
use App\Actions\Notifications\FirebaseMessaging;
use App\Jobs\SendMobilePushNotification;
use App\Models\User;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

function fakeFirebaseAccess(): string
{
    $disk = Storage::fake('local');
    $disk->put('service-account.json', json_encode([
        'type' => 'service_account',
        'project_id' => 'jimun-test',
        'private_key_id' => 'test-key',
        'client_email' => 'firebase@example.test',
        'private_key' => 'test-private-key',
    ], JSON_THROW_ON_ERROR));
    config(['services.firebase.credentials' => $disk->path('service-account.json')]);
    Cache::put('firebase:access-token:test-key', 'fcm-oauth-token');
    Http::preventStrayRequests();

    return 'https://fcm.googleapis.com/v1/projects/jimun-test/messages:send';
}

test('a changed name queues a push only for the mobile session that made the update', function () {
    Queue::fake([SendMobilePushNotification::class]);
    config(['services.firebase.credentials' => '/private/firebase.json', 'queue.default' => 'database']);

    $user = User::factory()->create(['name' => 'Nama Lama']);
    $tokens = app(MobileTokens::class);
    $session = $tokens->issue($user);
    $otherSession = $tokens->issue($user);
    $sessionId = DB::table('mobile_auth_sessions')->where('refresh_token_hash', hash('sha256', $session['refresh_token']))->value('id');

    $this->withToken($otherSession['access_token'])->putJson('/api/v1/mobile/push-token', ['token' => 'other-device'])->assertNoContent();
    Auth::forgetGuards();
    $this->withToken($session['access_token'])->putJson('/api/v1/mobile/push-token', ['token' => 'current-device'])->assertNoContent();

    $this->patchJson('/api/v1/user', ['name' => 'Nama Baru'])->assertOk()->assertJsonPath('data.name', 'Nama Baru');
    $this->patchJson('/api/v1/user', ['name' => 'Nama Baru'])->assertOk();
    $this->patchJson('/api/v1/user', ['name' => ''])->assertUnprocessable();

    $jobs = Queue::pushed(SendMobilePushNotification::class);
    expect($jobs)->toHaveCount(1)
        ->and($jobs->sole()->sessionId)->toBe($sessionId)
        ->and($jobs->sole()->connection)->toBeNull()
        ->and($jobs->sole()->queue)->toBeNull()
        ->and($jobs->sole()->event)->toBe('profile.name_updated');
});

test('a regular Sanctum token cannot register a push token or queue a profile push', function () {
    Queue::fake([SendMobilePushNotification::class]);
    config(['services.firebase.credentials' => '/private/firebase.json']);
    $user = User::factory()->create();

    $this->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertUnauthorized();
    $this->postJson('/api/v1/mobile/push-test')->assertUnauthorized();

    $this->withToken($user->createToken('Web client')->plainTextToken)
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertForbidden();
    $this->postJson('/api/v1/mobile/push-test')->assertForbidden();
    $this->patchJson('/api/v1/user', ['name' => 'Nama Baru'])->assertOk();
    Queue::assertNotPushed(SendMobilePushNotification::class);
});

test('a browser session cannot register a device token', function () {
    $this->actingAs(User::factory()->create(), 'web')
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertForbidden();
    $this->postJson('/api/v1/mobile/push-test')->assertForbidden();
});

test('registration moves an Android token between sessions and accepts explicit removal', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $tokens = app(MobileTokens::class);

    $this->withToken($tokens->issue($first)['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'shared-device'])->assertNoContent();
    Auth::forgetGuards();
    $this->withToken($tokens->issue($second)['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'shared-device'])->assertNoContent();

    $this->assertDatabaseHas('mobile_auth_sessions', ['user_id' => $first->id, 'fcm_token' => null]);
    $this->assertDatabaseHas('mobile_auth_sessions', ['user_id' => $second->id, 'fcm_token' => 'shared-device']);

    $this->putJson('/api/v1/mobile/push-token', ['token' => 'invalid token'])
        ->assertUnprocessable()->assertJsonValidationErrors('token');
    $this->putJson('/api/v1/mobile/push-token', ['token' => null])->assertNoContent();
    $this->assertDatabaseHas('mobile_auth_sessions', ['user_id' => $second->id, 'fcm_token' => null, 'fcm_token_hash' => null]);
});

test('the push job sends a native FCM message after access token refresh and removes an unregistered token', function () {
    $user = User::factory()->create();
    $tokens = app(MobileTokens::class);
    $session = $tokens->issue($user);
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertNoContent();
    $tokens->refresh($session['refresh_token']);

    $url = fakeFirebaseAccess();
    Http::fake([$url => Http::response([
        'error' => ['details' => [[
            '@type' => 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
            'errorCode' => 'UNREGISTERED',
        ]]],
    ], 404)]);

    $sessionId = DB::table('mobile_auth_sessions')->where('user_id', $user->id)->value('id');
    $job = new SendMobilePushNotification($sessionId, 'Nama diperbarui', 'Perubahan disimpan.', 'profile.name_updated');
    $job->handle(app(FirebaseMessaging::class));

    Http::assertSent(fn (Request $request) => $request->url() === $url
        && $request->hasHeader('Authorization', 'Bearer fcm-oauth-token')
        && $request['message']['token'] === 'android-device'
        && $request['message']['notification'] === ['title' => 'Nama diperbarui', 'body' => 'Perubahan disimpan.']
        && $request['message']['android']['notification']['channel_id'] === 'account-updates'
        && $request['message']['data']['event'] === 'profile.name_updated');
    $this->assertDatabaseHas('mobile_auth_sessions', ['id' => $sessionId, 'fcm_token' => null, 'fcm_token_hash' => null]);
});

test('a profile update on sync hosting sends the push without a queue worker', function () {
    config(['queue.default' => 'sync']);
    $url = fakeFirebaseAccess();
    Http::fake([$url => Http::response(['name' => 'projects/jimun-test/messages/profile'])]);
    $user = User::factory()->create(['name' => 'Nama Lama']);
    $session = app(MobileTokens::class)->issue($user);
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertNoContent();

    $this->patchJson('/api/v1/user', ['name' => 'Nama Baru'])->assertOk()->assertJsonPath('data.name', 'Nama Baru');

    Http::assertSent(fn (Request $request) => $request->url() === $url
        && $request['message']['token'] === 'android-device'
        && $request['message']['data']['event'] === 'profile.name_updated');
    $this->assertDatabaseCount('jobs', 0);
});

test('a push test sends a correlated notification for the authenticated mobile session', function () {
    $url = fakeFirebaseAccess();
    Http::fake([$url => Http::response(['name' => 'projects/jimun-test/messages/test'])]);
    $user = User::factory()->create();
    $session = app(MobileTokens::class)->issue($user);
    $testId = '5d654250-3cd0-4c2e-aaf4-22f28a7eeec0';
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertNoContent();

    $this->postJson('/api/v1/mobile/push-test', ['test_id' => $testId, 'token' => 'untrusted-device'])
        ->assertOk()->assertJsonPath('status', 'accepted');

    Http::assertSent(fn (Request $request) => $request->url() === $url
        && $request['message']['token'] === 'android-device'
        && $request['message']['data'] === ['event' => 'push.test', 'test_id' => $testId]);
});

test('a push test returns 409 when this session has no token', function () {
    $user = User::factory()->create();
    $session = app(MobileTokens::class)->issue($user);

    $this->withToken($session['access_token'])
        ->postJson('/api/v1/mobile/push-test', ['test_id' => '5d654250-3cd0-4c2e-aaf4-22f28a7eeec0'])
        ->assertConflict()->assertJsonPath('code', 'PUSH_TOKEN_MISSING');
});

test('a push test returns 502 with a safe diagnostic if the Laravel credentials are missing', function () {
    config(['services.firebase.credentials' => null]);
    $user = User::factory()->create();
    $session = app(MobileTokens::class)->issue($user);
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertNoContent();

    $this->postJson('/api/v1/mobile/push-test', ['test_id' => '5d654250-3cd0-4c2e-aaf4-22f28a7eeec0'])
        ->assertStatus(502)->assertExactJson(['code' => 'FCM_CREDENTIALS_MISSING']);
});

test('a push test reports Firebase token rejections without returning the upstream response', function (
    string $firebaseCode, int $firebaseStatus, string $apiCode, int $apiStatus, ?string $storedToken,
) {
    $url = fakeFirebaseAccess();
    Http::fake([$url => Http::response([
        'error' => [
            'message' => 'Private Firebase response',
            'details' => [[
                '@type' => 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
                'errorCode' => $firebaseCode,
            ]],
        ],
    ], $firebaseStatus)]);
    $user = User::factory()->create();
    $session = app(MobileTokens::class)->issue($user);
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertNoContent();

    $this->postJson('/api/v1/mobile/push-test', ['test_id' => '5d654250-3cd0-4c2e-aaf4-22f28a7eeec0'])
        ->assertStatus($apiStatus)->assertExactJson(['code' => $apiCode]);

    $this->assertDatabaseHas('mobile_auth_sessions', ['user_id' => $user->id, 'fcm_token' => $storedToken]);
})->with([
    'different project' => ['SENDER_ID_MISMATCH', 403, 'FCM_SENDER_ID_MISMATCH', 502, 'android-device'],
    'expired token' => ['UNREGISTERED', 404, 'PUSH_TOKEN_UNREGISTERED', 410, null],
]);

test('a queued push is skipped once the mobile session logs out', function () {
    $user = User::factory()->create();
    $tokens = app(MobileTokens::class);
    $session = $tokens->issue($user);
    $this->withToken($session['access_token'])
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertNoContent();
    $sessionId = DB::table('mobile_auth_sessions')->where('user_id', $user->id)->value('id');

    $this->postJson('/api/v1/auth/mobile/logout', ['refresh_token' => $session['refresh_token']])->assertNoContent();

    $messaging = $this->mock(FirebaseMessaging::class);
    $messaging->shouldNotReceive('send');
    (new SendMobilePushNotification($sessionId, 'Nama diperbarui', 'Perubahan disimpan.', 'profile.name_updated'))
        ->handle($messaging);
});
