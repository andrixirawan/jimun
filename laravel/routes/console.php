<?php

use App\Console\Commands\PingCariLead;
use App\Console\Commands\SendHourlyMobileBroadcast;
use App\Http\Controllers\PublicChatController;
use App\Models\TeamInvitation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Schedule::call(function () {
    TeamInvitation::query()
        ->whereNotNull('expires_at')
        ->where('expires_at', '<', now())
        ->delete();
})->daily()->description('Delete expired team invitations');

Schedule::command('sanctum:prune-expired --hours=24')->daily();

Schedule::call(PublicChatController::prune(...))->daily()->description('Delete expired public AI chats');

Schedule::call(function () {
    DB::table('mobile_login_codes')->where('expires_at', '<=', now())->delete();
    DB::table('mobile_auth_sessions')->where('expires_at', '<=', now())->delete();
})->hourly()->description('Delete expired mobile login codes and sessions');

Schedule::command(SendHourlyMobileBroadcast::class)
    ->hourly()
    ->timezone(SendHourlyMobileBroadcast::TIMEZONE)
    ->withoutOverlapping(60)
    ->appendOutputTo(storage_path('logs/mobile-broadcast.log'));

Schedule::command(PingCariLead::class)
    ->everySixHours()
    ->timezone('Asia/Jakarta')
    ->withoutOverlapping(60)
    ->appendOutputTo(storage_path('logs/carilead-keep-alive.log'));

Schedule::call(fn () => Artisan::call('queue:work', [
    'connection' => 'database',
    '--queue' => 'avatar-cleanup',
    '--stop-when-empty' => true,
    '--max-time' => 45,
    '--timeout' => 15,
    '--tries' => 0,
    '--sleep' => 0,
]))->name('Delete obsolete profile pictures')->everyMinute()->withoutOverlapping(2);
