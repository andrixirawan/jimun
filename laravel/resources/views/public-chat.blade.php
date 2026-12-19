<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>JIMUN AI</title>
    <link rel="icon" href="{{ asset('favicon.ico') }}">
    <link rel="stylesheet" href="{{ asset('ai-chat-assets/chat.css') }}">
    <script src="{{ asset('ai-chat-assets/chat.js') }}" defer></script>
</head>
<body>
    <aside id="sidebar" class="sidebar" aria-label="Menu JIMUN AI">
        <a class="brand" href="{{ route('public-chat.index') }}">
            <span class="brand-mark" aria-hidden="true">✦</span>
            <span>JIMUN AI</span>
        </a>
        <a class="new-chat" href="{{ route('public-chat.index') }}"><span aria-hidden="true">＋</span> Chat baru</a>
        <nav class="history" aria-labelledby="history-heading">
            <h2 id="history-heading">Riwayat</h2>
            <p id="history-empty" @if($conversations->isNotEmpty()) hidden @endif>Belum ada percakapan.</p>
            <ul id="history-list">
                @foreach ($conversations as $conversation)
                    <li><a href="{{ route('public-chat.show', $conversation->id, absolute: false) }}"
                        @if ($conversation->id === $selected?->id) aria-current="page" @endif>{{ \Illuminate\Support\Facades\Crypt::decryptString($conversation->title) }}</a></li>
                @endforeach
            </ul>
        </nav>
        <a class="home-link" href="{{ route('home') }}"><span aria-hidden="true">←</span> Beranda JIMUN</a>
    </aside>

    <main class="workspace">
        <header class="toolbar">
            <button id="menu-toggle" class="menu-toggle" type="button" aria-controls="sidebar" aria-expanded="false">Riwayat</button>
            <span class="workspace-name">Ruang percakapan</span>
            <form id="delete-chat" method="post"
                action="{{ $selected ? route('public-chat.destroy', $selected->id, absolute: false) : '#' }}"
                @unless($selected) hidden @endunless>
                @csrf
                @method('DELETE')
                <button type="submit">Hapus chat</button>
            </form>
        </header>

        <section id="chat-scroll" class="chat-scroll" aria-label="Percakapan" tabindex="0">
            <div class="chat-content">
                <div id="welcome" class="welcome" @if($messages !== []) hidden @endif>
                    <span class="welcome-mark" aria-hidden="true">✦</span>
                    <h1>Apa yang bisa saya bantu?</h1>
                    @if($available)
                        <div class="suggestions" aria-label="Contoh pertanyaan">
                            <button type="button" data-prompt="Bantu saya menyusun email tindak lanjut yang sopan.">Tulis email <span aria-hidden="true">↗</span></button>
                            <button type="button" data-prompt="Jelaskan cara kerja AI dengan contoh sederhana.">Pahami sebuah konsep <span aria-hidden="true">↗</span></button>
                            <button type="button" data-prompt="Buat rencana belajar pemrograman untuk pemula selama tujuh hari.">Susun rencana belajar <span aria-hidden="true">↗</span></button>
                        </div>
                    @endif
                </div>

                <div id="messages" class="messages">
                    @foreach ($messages as $message)
                        <article class="message {{ $message['role'] === 'user' ? 'from-user' : 'from-assistant' }}">
                            <h2>{{ $message['role'] === 'user' ? 'Anda' : 'JIMUN AI' }}</h2>
                            @if ($message['role'] === 'user')
                                <div class="message-text">{{ $message['content'] }}</div>
                            @else
                                <div class="message-text markdown">{!! \App\Http\Controllers\PublicChatController::renderMarkdown($message['content']) !!}</div>
                            @endif
                        </article>
                    @endforeach
                </div>
            </div>
        </section>

        <footer class="composer-area">
            <div class="composer-inner">
                <p id="chat-error" class="error" role="alert" hidden></p>
                <p id="chat-status" class="status" role="status" hidden></p>
                @unless($available)
                    <p class="unavailable" role="status">JIMUN AI belum siap menerima pesan.</p>
                @endunless

                <form id="chat-form" class="composer" method="post"
                    action="{{ route('public-chat.store', $selected?->id, absolute: false) }}">
                    @csrf
                    <label for="message" class="sr-only">Pesan untuk JIMUN AI</label>
                    <textarea id="message" name="message" rows="2" maxlength="3000" required
                        placeholder="Tulis pesan Anda…" aria-describedby="privacy"
                        @disabled(!$available)></textarea>
                    <button id="send-message" type="submit" aria-label="Kirim pesan" @disabled(!$available)>↑</button>
                </form>

                <p id="privacy" class="privacy">Pesan dikirim ke OpenAI. Hindari data sensitif. Riwayat tersedia di sesi ini dan dihapus setelah {{ $retentionDays }} hari tanpa aktivitas.</p>
                <noscript><p class="error">Aktifkan JavaScript untuk memakai chat.</p></noscript>
            </div>
        </footer>
    </main>
</body>
</html>
