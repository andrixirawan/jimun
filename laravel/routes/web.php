<?php

use App\Http\Controllers\Auth\ClientLoginController;
use App\Http\Controllers\Auth\GoogleLoginController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PublicChatController;
use App\Http\Controllers\Teams\TeamInvitationController;
use App\Http\Middleware\EnsureTeamMembership;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::inertia('/', 'welcome')->name('home');

Route::get('storage/avatars/{first}/{second}/{hash}.webp', function (string $first, string $second, string $hash) {
    $stream = Storage::disk('public')->readStream("avatars/{$first}/{$second}/{$hash}.webp");
    abort_if($stream === null, 404);

    return response()->stream(function () use ($stream): void {
        try {
            fpassthru($stream);
        } finally {
            fclose($stream);
        }
    }, 200, ['Content-Type' => 'image/webp', 'Cache-Control' => 'no-store']);
})->where(['first' => '[a-f0-9]{2}', 'second' => '[a-f0-9]{2}', 'hash' => '[a-f0-9]{64}'])
    ->withoutMiddleware('web');

Route::prefix('ai-chat')->name('public-chat.')->group(function () {
    Route::get('/', [PublicChatController::class, 'index'])->name('index');
    Route::get('/{conversation}', [PublicChatController::class, 'index'])->whereUuid('conversation')->name('show');
    Route::post('/{conversation?}', [PublicChatController::class, 'store'])
        ->whereUuid('conversation')->middleware('throttle:public-chat')->name('store');
    Route::delete('/{conversation}', [PublicChatController::class, 'destroy'])->whereUuid('conversation')->name('destroy');
});

Route::prefix('auth')->middleware('throttle:30,1')->group(function () {
    Route::get('web/login', [ClientLoginController::class, 'web'])->middleware('auth')->name('auth.web.login');
    Route::get('mobile/login', [ClientLoginController::class, 'startMobile'])->block(10, 5)->name('auth.mobile.login');

    Route::middleware('auth')->group(function () {
        Route::get('mobile/authorize', [ClientLoginController::class, 'authorizeMobile'])->name('auth.mobile.authorize');
        Route::post('mobile/authorize', [ClientLoginController::class, 'approveMobile'])->block(10, 5)->name('auth.mobile.approve');
        Route::post('mobile/switch-account', [ClientLoginController::class, 'switchAccount'])->block(10, 5)->name('auth.mobile.switch');
    });

    Route::get('google/redirect', [GoogleLoginController::class, 'redirect'])->middleware('guest')->block(30, 10)->name('auth.google.redirect');
    Route::get('google/callback', [GoogleLoginController::class, 'callback'])->block(30, 10)->name('auth.google.callback');
    Route::post('google/link', [GoogleLoginController::class, 'link'])
        ->middleware(['auth', 'verified', RequirePassword::using(null, (int) config('auth.password_timeout'))])
        ->block(30, 10)->name('auth.google.link');
});

Route::prefix('{current_team}')
    ->middleware(['auth', 'verified', EnsureTeamMembership::class])
    ->group(function () {
        Route::get('dashboard', DashboardController::class)->name('dashboard');
    });

Route::middleware(['auth'])->group(function () {
    Route::post('invitations/{invitation}/accept', [TeamInvitationController::class, 'accept'])->name('invitations.accept');
    Route::delete('invitations/{invitation}', [TeamInvitationController::class, 'decline'])->name('invitations.decline');
});

require __DIR__.'/settings.php';
