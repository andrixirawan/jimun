<!doctype html>
<html lang="id" @class(['public-chat', 'dark' => ($appearance ?? 'system') === 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="robots" content="noindex, nofollow">
        <title>JIMUN AI</title>
        <link rel="icon" href="{{ asset('favicon.ico') }}">
        @fonts
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/public-chat.tsx'])
    </head>
    <body class="bg-background font-sans text-foreground antialiased">
        <div id="public-chat-root" data-chat="{{ \Illuminate\Support\Js::encode($chat) }}">
            <main class="grid min-h-dvh place-content-center gap-3 p-6 text-center">
                <h1 class="text-3xl font-semibold">Apa yang bisa saya bantu?</h1>
                @unless($chat['available'])
                    <p class="text-muted-foreground">JIMUN AI belum siap menerima pesan.</p>
                @endunless
                <noscript>Aktifkan JavaScript untuk memakai chat.</noscript>
            </main>
        </div>
    </body>
</html>
