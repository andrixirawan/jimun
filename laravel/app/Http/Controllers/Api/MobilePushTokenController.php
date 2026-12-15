<?php

namespace App\Http\Controllers\Api;

use App\Actions\Auth\MobileTokens;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class MobilePushTokenController extends Controller
{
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
