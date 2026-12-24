<?php

namespace App\Http\Controllers\Api;

use App\Actions\Auth\MobileTokens;
use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Jobs\SendMobilePushNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Laravel\Fortify\Features;
use Throwable;

class UserProfileController extends Controller
{
    use ProfileValidationRules;

    public function sendVerification(Request $request): JsonResponse
    {
        abort_unless(Features::enabled(Features::emailVerification()), 404);

        $user = $request->user();
        if (! $user->hasVerifiedEmail()) {
            $user->sendEmailVerificationNotification();
        }

        return UserResource::make($user)->response()->header('Cache-Control', 'no-store');
    }

    public function update(Request $request, MobileTokens $mobileTokens): JsonResponse
    {
        $validated = $request->validate(['name' => $this->nameRules()]);
        $user = $request->user();
        $user->fill(['name' => $validated['name']]);
        $nameChanged = $user->isDirty('name');
        $saved = DB::transaction(function () use ($user): bool {
            $saved = $user->save();
            $user->setRelation('identity', $user->identity()->firstOrCreate());

            return $saved;
        });

        if ($saved && $nameChanged && filled(config('services.firebase.credentials'))) {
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

        return UserResource::make($user)->response()->header('Cache-Control', 'no-store');
    }
}
