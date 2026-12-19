<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('public_chat_conversations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('visitor', 64);
            $table->text('title');
            $table->longText('transcript');
            $table->timestamps();
            $table->index(['visitor', 'updated_at']);
            $table->index('updated_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('public_chat_conversations');
    }
};
