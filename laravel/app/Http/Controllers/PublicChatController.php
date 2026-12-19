<?php

namespace App\Http\Controllers;

use App\Ai\Agents\PublicChatAssistant;
use Generator;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Contracts\Cache\LockProvider;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\Str;
use Laravel\Ai\Streaming\Events\StreamEnd;
use Laravel\Ai\Streaming\Events\TextDelta;
use LogicException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class PublicChatController extends Controller
{
    private const RETENTION_DAYS = 7;

    private const MAX_CONVERSATIONS = 20;

    private const MAX_MESSAGES = 60;

    public function index(Request $request, ?string $conversation = null): Response
    {
        $visitor = $request->session()->remember('public_chat_visitor', fn (): string => hash('sha256', Str::random(64)));
        $conversations = $this->conversations($visitor);
        $selected = $conversation === null ? null : (clone $conversations)->where('id', $conversation)->first();
        abort_if($conversation !== null && $selected === null, 404);

        $headers = ['Cache-Control' => 'private, no-store'];
        if (app()->isProduction() || ! Vite::isRunningHot()) {
            $headers['Content-Security-Policy'] = "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
        }

        $messages = $selected === null ? [] : $this->transcript($selected->transcript);

        return response()->view('public-chat', ['chat' => [
            'conversations' => $conversations->orderByDesc('updated_at')->orderByDesc('id')
                ->limit(self::MAX_CONVERSATIONS)->get(['id', 'title'])
                ->map(fn (object $row): array => ['id' => $row->id, 'title' => Crypt::decryptString($row->title)]),
            'selected' => $selected?->id,
            'messages' => array_map(fn (array $message): array => [
                ...$message,
                'html' => $message['role'] === 'assistant' ? self::renderMarkdown($message['content']) : null,
            ], $messages),
            'available' => filled(config('ai.providers.openai.key')) && config('public-chat.daily_limit') > 0,
            'retentionDays' => self::RETENTION_DAYS,
            'csrfToken' => $request->session()->token(),
        ]], headers: $headers);
    }

    public function store(Request $request, ?string $conversation = null): StreamedResponse
    {
        $visitor = $this->visitor($request);
        $key = config('ai.providers.openai.key');
        abort_unless(is_string($key) && filled($key) && config('public-chat.daily_limit') > 0, 503, 'JIMUN AI sedang tidak tersedia.');

        $message = $request->validate([
            'message' => ['required', 'string', 'max:3000'],
        ], [
            'message.required' => 'Tulis pesan terlebih dahulu.',
            'message.string' => 'Pesan harus berupa teks.',
            'message.max' => 'Pesan maksimal 3.000 karakter.',
        ])['message'];

        if ($conversation !== null) {
            abort_unless($this->conversations($visitor)->where('id', $conversation)->exists(), 404);
        }

        return response()->stream(function () use ($conversation, $key, $message, $visitor): Generator {
            $lock = $this->lock('public-chat:visitor:'.$visitor, 90);
            if (! $lock->get()) {
                yield $this->event(['error' => 'Sebuah pesan masih diproses. Tunggu sampai selesai.']);

                return;
            }

            $previousAbortSetting = ignore_user_abort(true);

            try {
                $conversations = $this->conversations($visitor);
                $selected = $conversation === null ? null : (clone $conversations)->where('id', $conversation)->first();
                abort_if($conversation !== null && $selected === null, 404, 'Percakapan sudah tidak tersedia.');
                abort_if($selected === null && $conversations->count() >= self::MAX_CONVERSATIONS, 422, 'Hapus satu percakapan sebelum memulai yang baru.');

                $history = $selected === null ? [] : $this->transcript($selected->transcript);
                abort_if(count($history) >= self::MAX_MESSAGES, 422, 'Percakapan ini sudah mencapai batas. Mulai percakapan baru.');

                $this->reserveDailyRequest();
                yield $this->event(['status' => 'waiting']);

                if (connection_aborted()) {
                    return;
                }

                $moderation = Http::withToken($key)->acceptJson()->connectTimeout(4)->timeout(8)
                    ->post('https://api.openai.com/v1/moderations', [
                        'model' => 'omni-moderation-latest',
                        'input' => $message,
                    ])->throw()->json('results.0.flagged');

                abort_if($moderation === true, 422, 'Pesan ini tidak dapat diproses. Coba ubah isi pesan.');
                abort_unless($moderation === false, 502);

                $answer = '';
                $reason = null;

                $assistant = new PublicChatAssistant(array_slice($history, -8), $visitor);
                foreach ($assistant->stream($message, model: config('public-chat.model')) as $event) {
                    if ($event instanceof TextDelta) {
                        $answer .= $event->delta;
                        yield $this->event(['delta' => $event->delta]);
                    } elseif ($event instanceof StreamEnd) {
                        $reason = $event->reason;
                    }

                    if (connection_aborted()) {
                        return;
                    }
                }

                abort_unless(in_array($reason, ['stop', 'length'], true) && filled($answer), 502);

                $history[] = ['role' => 'user', 'content' => $message];
                $history[] = ['role' => 'assistant', 'content' => $answer];
                $transcript = Crypt::encrypt($history);
                $title = $selected === null
                    ? Str::limit(Str::squish($message), 56)
                    : Crypt::decryptString($selected->title);

                if ($selected === null) {
                    $conversation = (string) Str::uuid7();
                    DB::table('public_chat_conversations')->insert([
                        'id' => $conversation,
                        'visitor' => $visitor,
                        'title' => Crypt::encryptString($title),
                        'transcript' => $transcript,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } else {
                    $updated = DB::table('public_chat_conversations')->where('visitor', $visitor)->where('id', $conversation)->update([
                        'transcript' => $transcript,
                        'updated_at' => now(),
                    ]);
                    abort_if($updated === 0, 404, 'Percakapan sudah tidak tersedia.');
                }

                yield $this->event([
                    'id' => $conversation,
                    'url' => route('public-chat.show', $conversation, absolute: false),
                    'title' => $title,
                    'html' => self::renderMarkdown($answer),
                    'truncated' => $reason === 'length',
                ]);
            } catch (Throwable $exception) {
                if ($exception instanceof HttpExceptionInterface && $exception->getStatusCode() < 500) {
                    yield $this->event(['error' => $exception->getMessage()]);

                    return;
                }

                Log::warning('Public chat generation failed.', [
                    'exception_type' => $exception::class,
                    'upstream_status' => $exception instanceof RequestException ? $exception->response->status() : null,
                ]);
                yield $this->event(['error' => 'JIMUN AI belum bisa menjawab. Coba lagi sebentar.']);
            } finally {
                $lock->release();
                ignore_user_abort((bool) $previousAbortSetting);
            }
        }, headers: [
            'Content-Type' => 'application/x-ndjson; charset=UTF-8',
            'Cache-Control' => 'private, no-store, no-transform',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function destroy(Request $request, string $conversation): RedirectResponse
    {
        $visitor = $this->visitor($request);
        $deleted = $this->lock('public-chat:visitor:'.$visitor, 10)
            ->get(fn (): int => $this->conversations($visitor)->where('id', $conversation)->delete());

        abort_if($deleted === false, 409, 'Tunggu sampai pesan selesai sebelum menghapus percakapan.');
        abort_if($deleted === 0, 404);

        return redirect()->route('public-chat.index');
    }

    public static function prune(): void
    {
        DB::table('public_chat_conversations')->where('updated_at', '<=', now()->subDays(self::RETENTION_DAYS))->delete();
    }

    public static function renderMarkdown(string $content): string
    {
        return strip_tags(
            Str::markdown($content, ['html_input' => 'strip', 'allow_unsafe_links' => false, 'max_nesting_level' => 12]),
            '<p><br><ul><ol><li><strong><em><code><pre><blockquote><h1><h2><h3><h4><h5><h6><hr>',
        );
    }

    private function visitor(Request $request): string
    {
        $visitor = $request->session()->get('public_chat_visitor');
        abort_unless(is_string($visitor), 419, 'Muat ulang halaman sebelum mengirim pesan.');

        return $visitor;
    }

    private function conversations(string $visitor): Builder
    {
        return DB::table('public_chat_conversations')
            ->where('visitor', $visitor)
            ->where('updated_at', '>', now()->subDays(self::RETENTION_DAYS));
    }

    /** @return list<array{role: string, content: string}> */
    private function transcript(string $encrypted): array
    {
        return Crypt::decrypt($encrypted);
    }

    private function reserveDailyRequest(): void
    {
        $cache = Cache::store('database');
        $day = now('UTC')->startOfDay();
        $counter = 'public-chat:daily:'.$day->toDateString();
        $reserved = $this->lock('public-chat:daily-reservation', 10)->block(3, function () use ($cache, $counter, $day): bool {
            $used = (int) $cache->get($counter, 0);

            return $used < config('public-chat.daily_limit')
                && $cache->put($counter, $used + 1, $day->addDay());
        });

        abort_unless($reserved, 429, 'Kuota JIMUN AI hari ini sudah habis. Coba lagi besok.');
    }

    private function lock(string $key, int $seconds): Lock
    {
        $store = Cache::store('database')->getStore();
        throw_unless($store instanceof LockProvider, LogicException::class, 'Public chat requires a shared cache with atomic locks.');

        return $store->lock($key, $seconds);
    }

    /** @param array<string, string|bool> $payload */
    private function event(array $payload): string
    {
        return json_encode($payload, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE)."\n";
    }
}
