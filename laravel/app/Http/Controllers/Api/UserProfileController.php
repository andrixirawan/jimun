<?php

namespace App\Http\Controllers\Api;

use App\Actions\Auth\MobileTokens;
use App\Actions\Users\UpdateUserProfile;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProfileUpdateRequest;
use App\Http\Resources\UserResource;
use App\Jobs\SendMobilePushNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Fortify\Features;
use Throwable;

class UserProfileController extends Controller
{
    public function sendVerification(Request $request): JsonResponse
    {
        abort_unless(Features::enabled(Features::emailVerification()), 404);

        $user = $request->user();
        if (! $user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }

        return UserResource::make($user)->response()->header('Cache-Control', 'no-store');
    }

    public function update(ProfileUpdateRequest $request, MobileTokens $mobileTokens, UpdateUserProfile $updateProfile): JsonResponse
    {
        $user = $request->user();
        $updated = $updateProfile->handle($user, $request->validated(), $request->file('avatar'));

        if ($updated->wasChanged('name') && filled(config('services.firebase.credentials'))) {
            try {
                $sessionId = $mobileTokens->activeSession($user->id, $user->currentAccessToken())
                    ?->whereNotNull('fcm_token')->value('id');

                if ($sessionId !== null) {
                    SendMobilePushNotification::dispatch(
                        $sessionId,
                        title: 'Nama berhasil diperbarui',
                        body: 'Perubahan nama akun JIMUN Anda sudah disimpan.',
                        event: 'profile.name_updated',
                    )->afterCommit();
                }
            } catch (Throwable $exception) {
                report($exception);
            }
        }

        return UserResource::make($updated)->response()->header('Cache-Control', 'no-store');
    }
}
