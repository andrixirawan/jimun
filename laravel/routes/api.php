<?php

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

    Route::prefix('auth/mobile')->middleware('throttle:30,1')->group(function () {
        Route::post('exchange', [MobileTokenController::class, 'exchange'])->name('api.v1.mobile.exchange');
        Route::post('refresh', [MobileTokenController::class, 'refresh'])->name('api.v1.mobile.refresh');
        Route::post('logout', [MobileTokenController::class, 'destroy'])->name('api.v1.mobile.logout');
    });
});
