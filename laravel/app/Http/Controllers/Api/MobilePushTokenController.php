<?php

namespace App\Http\Controllers\Api;

use App\Actions\Auth\MobileTokens;
use App\Actions\Notifications\FirebaseMessaging;
use App\Actions\Notifications\FirebaseMessagingException;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class MobilePushTokenController extends Controller
{
    public function test(Request $request, MobileTokens $mobileTokens, FirebaseMessaging $messaging): JsonResponse
    {
        $user = $request->user();
        $session = $mobileTokens->activeSession($user->id, $user->currentAccessToken())?->first(['id', 'fcm_token']);
        abort_if($session === null, 403);

        $validated = $request->validate(['test_id' => ['required', 'uuid']]);
        $token = $session->fcm_token;
        if (! is_string($token)) {
            return response()->json(['code' => 'PUSH_TOKEN_MISSING'], 409);
        }

        try {
            $sent = $messaging->send(
                $token,
                title: 'Tes notifikasi JIMUN',
                body: 'Perangkat ini menerima push dari JIMUN.',
                event: 'push.test',
                data: ['test_id' => $validated['test_id']],
            );
        } catch (FirebaseMessagingException $exception) {
            report($exception);

            return response()->json(['code' => $exception->getMessage()], 502);
        }

        if (! $sent) {
            DB::table('mobile_auth_sessions')
                ->where('id', $session->id)
                ->where('fcm_token_hash', hash('sha256', $token))
                ->update(['fcm_token' => null, 'fcm_token_hash' => null]);

            return response()->json(['code' => 'PUSH_TOKEN_UNREGISTERED'], 410);
        }

        return response()->json(['status' => 'accepted']);
    }

    public function update(Request $request, MobileTokens $mobileTokens): Response
    {
        $user = $request->user();
        $activeSession = $mobileTokens->activeSession($user->id, $user->currentAccessToken());
        abort_if($activeSession === null, 403);

        $token = $request->validate([
            'token' => ['present', 'nullable', 'string', 'max:4096', 'regex:/\A[\x21-\x7E]+\z/'],
        ])['token'];

        DB::transaction(function () use ($activeSession, $token): void {
            $session = $activeSession->lockForUpdate()->first(['id']);
            abort_if($session === null, 403);

            $tokenHash = $token === null ? null : hash('sha256', $token);

            if ($tokenHash !== null) {
                DB::table('mobile_auth_sessions')
                    ->where('fcm_token_hash', $tokenHash)
                    ->where('id', '!=', $session->id)
                    ->update(['fcm_token' => null, 'fcm_token_hash' => null]);
            }

            DB::table('mobile_auth_sessions')->where('id', $session->id)
                ->update(['fcm_token' => $token, 'fcm_token_hash' => $tokenHash]);
        }, 3);

        return response()->noContent();
    }
}
