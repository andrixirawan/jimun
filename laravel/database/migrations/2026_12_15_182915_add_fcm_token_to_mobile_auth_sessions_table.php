<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('mobile_auth_sessions', function (Blueprint $table) {
            $table->text('fcm_token')->nullable();
            $table->char('fcm_token_hash', 64)->nullable()->unique();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('mobile_auth_sessions', function (Blueprint $table) {
            $table->dropUnique(['fcm_token_hash']);
            $table->dropColumn(['fcm_token', 'fcm_token_hash']);
        });
    }
};
