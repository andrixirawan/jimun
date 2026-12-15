<?php

use App\Http\Controllers\Api\MobilePushTokenController;
use App\Http\Controllers\Api\UserProfileController;
use App\Http\Controllers\Auth\MobileGoogleController;
use App\Http\Controllers\Auth\MobileTokenController;
use App\Http\Resources\UserResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('user', fn (Request $request) => UserResource::make($request->user())
        ->response()
        ->header('Cache-Control', 'no-store'))
        ->middleware('auth:sanctum')
        ->name('api.v1.user');
    Route::patch('user', [UserProfileController::class, 'update'])
        ->middleware('auth:sanctum')
        ->name('api.v1.user.update');

    Route::put('mobile/push-token', [MobilePushTokenController::class, 'update'])
        ->middleware(['auth:sanctum', 'throttle:30,1'])
        ->name('api.v1.mobile.push-token.update');
    Route::post('mobile/push-test', [MobilePushTokenController::class, 'test'])
        ->middleware(['auth:sanctum', 'throttle:5,1,push-test'])
        ->name('api.v1.mobile.push-test');

    Route::prefix('auth/mobile')->middleware('throttle:30,1')->group(function () {
        Route::post('google/challenge', [MobileGoogleController::class, 'challenge'])->name('api.v1.mobile.google.challenge');
        Route::post('google', [MobileGoogleController::class, 'login'])->name('api.v1.mobile.google.login');
        Route::post('google/two-factor', [MobileGoogleController::class, 'twoFactor'])->name('api.v1.mobile.google.two-factor');
        Route::post('exchange', [MobileTokenController::class, 'exchange'])->name('api.v1.mobile.exchange');
        Route::post('refresh', [MobileTokenController::class, 'refresh'])->name('api.v1.mobile.refresh');
        Route::post('logout', [MobileTokenController::class, 'destroy'])->name('api.v1.mobile.logout');
    });
});
