<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Auth\MobileTokens;
use App\Actions\Auth\SendLoginNotification;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class MobileTokenController extends Controller
{
    public function __construct(private MobileTokens $tokens) {}

    public function exchange(Request $request, SendLoginNotification $notification): JsonResponse
    {
        $input = $request->validate([
            'code' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
            'code_verifier' => ['required', 'string', 'regex:/\A[A-Za-z0-9._~-]{43,128}\z/'],
        ]);

        $login = $this->tokens->exchange($input['code'], $input['code_verifier']);

        abort_if($login === null, 401, 'The login code is invalid or expired.');

        $notification->send($login['user'], $request, 'Aplikasi JIMUN', 'Otorisasi melalui browser');

        return response()->json($login['tokens'])->header('Cache-Control', 'no-store');
    }

    public function refresh(Request $request): JsonResponse
    {
        $tokens = $this->tokens->refresh($this->refreshToken($request));

        abort_if($tokens === null, 401, 'The mobile session is invalid or expired.');

        return response()->json($tokens)->header('Cache-Control', 'no-store');
    }

    public function destroy(Request $request): Response
    {
        $this->tokens->revoke($this->refreshToken($request));

        return response()->noContent()->header('Cache-Control', 'no-store');
    }

    private function refreshToken(Request $request): string
    {
        return $request->validate([
            'refresh_token' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
        ])['refresh_token'];
    }
}
