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

test('a changed name queues a push only for the mobile session that made the update', function () {
    Queue::fake([SendMobilePushNotification::class]);
    config(['services.firebase.credentials' => '/private/firebase.json']);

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
        ->and($jobs->sole()->connection)->toBe('database')
        ->and($jobs->sole()->queue)->toBe('push')
        ->and($jobs->sole()->event)->toBe('profile.name_updated');
});

test('a regular Sanctum token cannot register a push token or queue a profile push', function () {
    Queue::fake([SendMobilePushNotification::class]);
    config(['services.firebase.credentials' => '/private/firebase.json']);
    $user = User::factory()->create();

    $this->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertUnauthorized();

    $this->withToken($user->createToken('Web client')->plainTextToken)
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertForbidden();
    $this->patchJson('/api/v1/user', ['name' => 'Nama Baru'])->assertOk();
    Queue::assertNotPushed(SendMobilePushNotification::class);
});

test('a browser session cannot register a device token', function () {
    $this->actingAs(User::factory()->create(), 'web')
        ->putJson('/api/v1/mobile/push-token', ['token' => 'android-device'])->assertForbidden();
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

    $disk = Storage::fake('local');
    $disk->put('service-account.json', json_encode([
        'type' => 'service_account',
        'project_id' => 'jimun-test',
        'private_key_id' => 'test-key',
    ], JSON_THROW_ON_ERROR));
    config(['services.firebase.credentials' => $disk->path('service-account.json')]);
    Cache::put('firebase:access-token:test-key', 'fcm-oauth-token');
    $url = 'https://fcm.googleapis.com/v1/projects/jimun-test/messages:send';
    Http::preventStrayRequests();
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
