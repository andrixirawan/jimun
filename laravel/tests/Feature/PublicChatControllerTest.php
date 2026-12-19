<?php

use App\Ai\Agents\PublicChatAssistant;
use App\Http\Controllers\PublicChatController;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Laravel\Ai\Prompts\AgentPrompt;

beforeEach(function () {
    config(['ai.providers.openai.key' => 'test-key', 'public-chat.daily_limit' => 150]);
});

test('guests can stream a reply and continue the encrypted conversation', function () {
    Http::preventStrayRequests()->fake([
        'https://api.openai.com/v1/moderations' => Http::response(['results' => [['flagged' => false]]]),
    ]);
    PublicChatAssistant::fake(['**Halo** pembaca!', 'Kita sedang membahas sapaan.'])->preventStrayPrompts();

    $this->get(route('public-chat.index'))->assertOk()->assertSee('Apa yang bisa saya bantu?');
    $response = $this->postJson(route('public-chat.store'), ['message' => 'Buat sapaan'])
        ->assertOk()->assertHeader('X-Accel-Buffering', 'no')->assertStreamed();

    expect($response->streamedContent())->toContain('"delta":', '<strong>Halo<\/strong>');
    $conversation = DB::table('public_chat_conversations')->sole();
    expect($conversation->title)->not->toContain('Buat sapaan')
        ->and($conversation->transcript)->not->toContain('Halo')
        ->and(Crypt::decrypt($conversation->transcript))->toBe([
            ['role' => 'user', 'content' => 'Buat sapaan'],
            ['role' => 'assistant', 'content' => '**Halo** pembaca!'],
        ]);

    $this->postJson(route('public-chat.store', $conversation->id), ['message' => 'Apa topiknya?'])
        ->assertOk()->assertStreamed()->streamedContent();

    PublicChatAssistant::assertPrompted(fn (AgentPrompt $prompt): bool => $prompt->prompt === 'Apa topiknya?'
        && collect($prompt->agent->messages())->map->content->all() === ['Buat sapaan', '**Halo** pembaca!']);

    $this->get(route('public-chat.show', $conversation->id))
        ->assertOk()->assertSee('Kita sedang membahas sapaan.');
});

test('visitors can delete their own chat and other sessions get a 404', function () {
    Http::preventStrayRequests()->fake([
        'https://api.openai.com/v1/moderations' => Http::response(['results' => [['flagged' => false]]]),
    ]);
    PublicChatAssistant::fake(['Halo dari AI']);
    $this->get(route('public-chat.index'));
    $owner = session('public_chat_visitor');
    $this->postJson(route('public-chat.store'), ['message' => 'Halo dari pengunjung'])->streamedContent();
    $id = DB::table('public_chat_conversations')->value('id');

    $this->withSession(['public_chat_visitor' => Str::random(64)]);
    $this->get(route('public-chat.index'))->assertDontSee('Halo dari pengunjung');
    $this->get(route('public-chat.show', $id))->assertNotFound();
    $this->postJson(route('public-chat.store', $id), ['message' => 'Halo'])->assertNotFound();
    $this->delete(route('public-chat.destroy', $id))->assertNotFound();
    $this->assertDatabaseHas('public_chat_conversations', ['id' => $id]);

    $this->withSession(['public_chat_visitor' => $owner])
        ->delete(route('public-chat.destroy', $id))->assertRedirect(route('public-chat.index'));
    $this->assertDatabaseMissing('public_chat_conversations', ['id' => $id]);
});

test('chat is unavailable before the server key is set', function () {
    config(['ai.providers.openai.key' => null]);
    Http::preventStrayRequests();

    $this->get(route('public-chat.index'))->assertOk()->assertSee('JIMUN AI belum siap menerima pesan.');
    $this->postJson(route('public-chat.store'), ['message' => 'Halo'])->assertServiceUnavailable();

    Http::assertNothingSent();
});

test('invalid prompts are rejected before outbound calls', function (mixed $message, string $error) {
    Http::preventStrayRequests();
    $this->get(route('public-chat.index'));
    $this->postJson(route('public-chat.store'), ['message' => $message])
        ->assertUnprocessable()->assertJsonValidationErrors(['message' => $error]);
    Http::assertNothingSent();
})->with([
    ['   ', 'Tulis pesan terlebih dahulu.'],
    [['Halo'], 'Pesan harus berupa teks.'],
    [str_repeat('a', 3001), 'Pesan maksimal 3.000 karakter.'],
]);

test('moderated input and exhausted daily quota do not reach text generation', function () {
    config(['public-chat.daily_limit' => 1]);
    Http::preventStrayRequests()->fake([
        'https://api.openai.com/v1/moderations' => Http::response(['results' => [['flagged' => true]]]),
    ]);
    PublicChatAssistant::fake()->preventStrayPrompts();
    $this->get(route('public-chat.index'));

    $flagged = $this->postJson(route('public-chat.store'), ['message' => 'Flagged fixture'])->streamedContent();
    $limited = $this->postJson(route('public-chat.store'), ['message' => 'Another fixture'])->streamedContent();

    expect($flagged)->toContain('Pesan ini tidak dapat diproses');
    expect($limited)->toContain('Kuota JIMUN AI hari ini sudah habis');
    PublicChatAssistant::assertNeverPrompted();
    Http::assertSentCount(1);
    $this->assertDatabaseEmpty('public_chat_conversations');
});

test('provider failures keep the transcript empty and hide provider details', function () {
    Http::preventStrayRequests()->fake([
        'https://api.openai.com/v1/moderations' => Http::response(['results' => [['flagged' => false]]]),
        'https://api.openai.com/v1/responses' => Http::response(['error' => ['message' => 'private upstream detail']], 401),
    ]);
    $this->get(route('public-chat.index'));

    $response = $this->postJson(route('public-chat.store'), ['message' => 'Halo'])->streamedContent();

    expect($response)->toContain('JIMUN AI belum bisa menjawab')->not->toContain('private upstream detail');
    $this->assertDatabaseEmpty('public_chat_conversations');
});

test('the OpenAI gateway streams text with the configured budget and private request options', function () {
    config(['public-chat.model' => 'gpt-6-luna']);
    $events = [
        ['type' => 'response.created', 'response' => ['id' => 'resp_fixture']],
        ['type' => 'response.output_text.delta', 'delta' => 'Halo dari gateway.'],
        ['type' => 'response.completed', 'response' => [
            'id' => 'resp_fixture',
            'status' => 'completed',
            'output' => [['type' => 'message', 'status' => 'completed']],
        ]],
    ];
    $body = collect($events)->map(fn (array $event): string => 'data: '.json_encode($event)."\n\n")->implode('');
    Http::preventStrayRequests()->fake([
        'https://api.openai.com/v1/moderations' => Http::response(['results' => [['flagged' => false]]]),
        'https://api.openai.com/v1/responses' => Http::response($body, headers: ['Content-Type' => 'text/event-stream']),
    ]);
    $this->get(route('public-chat.index'));
    $visitor = session('public_chat_visitor');
    $stream = $this->postJson(route('public-chat.store'), ['message' => 'Halo'])->streamedContent();

    expect($stream)->toContain('"delta":"Halo dari gateway."', '"html":"<p>Halo dari gateway.');
    Http::assertSent(fn (ClientRequest $request): bool => $request->url() === 'https://api.openai.com/v1/responses'
        && $request['model'] === 'gpt-6-luna'
        && $request['stream'] === true
        && $request['store'] === false
        && $request['max_output_tokens'] === 2048
        && $request['safety_identifier'] === $visitor
        && empty($request['tools']));
});

test('rendered markdown preserves formatting without executable tags or remote images', function () {
    $html = PublicChatController::renderMarkdown("**tebal** <script>bad()</script>\n\n![gambar](https://example.com/track.png)");

    expect($html)->toContain('<strong>tebal</strong>')->not->toContain('<script', '<img', 'https://example.com');
});

test('inactive chats disappear from the session and are pruned after seven days', function () {
    Http::preventStrayRequests()->fake([
        'https://api.openai.com/v1/moderations' => Http::response(['results' => [['flagged' => false]]]),
    ]);
    PublicChatAssistant::fake(['Halo']);
    $this->freezeTime();
    $this->get(route('public-chat.index'));
    $this->postJson(route('public-chat.store'), ['message' => 'Chat lama'])->streamedContent();
    $id = DB::table('public_chat_conversations')->value('id');

    $this->travel(7)->days();

    $this->get(route('public-chat.show', $id))->assertNotFound();
    PublicChatController::prune();
    $this->assertDatabaseMissing('public_chat_conversations', ['id' => $id]);
});
