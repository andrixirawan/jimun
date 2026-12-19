const form = document.querySelector('#chat-form');
const input = document.querySelector('#message');
const send = document.querySelector('#send-message');
const welcome = document.querySelector('#welcome');
const messages = document.querySelector('#messages');
const scroll = document.querySelector('#chat-scroll');
const error = document.querySelector('#chat-error');
const status = document.querySelector('#chat-status');
const historyList = document.querySelector('#history-list');
const deleteForm = document.querySelector('#delete-chat');
const menu = document.querySelector('#menu-toggle');
const sidebar = document.querySelector('#sidebar');

function toggleSidebar(open) {
    sidebar.toggleAttribute('data-open', open);
    menu.setAttribute('aria-expanded', String(open));
}

menu.addEventListener('click', () => toggleSidebar(!sidebar.hasAttribute('data-open')));
document.addEventListener('pointerdown', (event) => {
    if (!sidebar.contains(event.target) && !menu.contains(event.target)) {
        toggleSidebar(false);
    }
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebar.hasAttribute('data-open')) {
        toggleSidebar(false);
        menu.focus();
    }
});
matchMedia('(max-width: 720px)').addEventListener('change', () => toggleSidebar(false));

deleteForm.addEventListener('submit', (event) => {
    if (!confirm('Hapus percakapan ini?')) event.preventDefault();
});

document.querySelectorAll('[data-prompt]').forEach((button) => {
    button.addEventListener('click', () => {
        input.value = button.dataset.prompt;
        input.focus();
    });
});

input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && matchMedia('(pointer: fine)').matches) {
        event.preventDefault();
        if (!send.disabled) form.requestSubmit();
    }
});

function showStatus(text) {
    status.textContent = text;
    status.hidden = !text;
}

function scrollToLatest() {
    scroll.scrollTop = scroll.scrollHeight;
}

function appendMessage(role, text) {
    const article = document.createElement('article');
    article.className = `message from-${role}`;
    const heading = document.createElement('h2');
    heading.textContent = role === 'user' ? 'Anda' : 'JIMUN AI';
    const content = document.createElement('div');
    content.className = 'message-text';
    content.textContent = text;
    article.append(heading, content);
    messages.append(article);

    return { article, content };
}

function selectConversation(url, title) {
    form.setAttribute('action', url);
    deleteForm.setAttribute('action', url);
    deleteForm.hidden = false;
    window.history.replaceState(null, '', url);

    historyList.querySelector('[aria-current]')?.removeAttribute('aria-current');
    let link = [...historyList.querySelectorAll('a')].find((entry) => entry.getAttribute('href') === url);
    if (!link) {
        const item = document.createElement('li');
        link = document.createElement('a');
        item.append(link);
        link.setAttribute('href', url);
    }

    link.textContent = title;
    link.setAttribute('aria-current', 'page');
    historyList.prepend(link.parentElement);
    document.querySelector('#history-empty').hidden = true;
}

async function readEvents(response, handleEvent) {
    if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        if ([403, 419].includes(response.status)) throw new Error('Sesi halaman berakhir. Muat ulang halaman.');
        if (response.status === 404) throw new Error('Percakapan sudah tidak tersedia.');
        if (response.status === 429) throw new Error('Terlalu banyak pesan. Coba lagi nanti.');
        if (response.status === 422) throw new Error(data.errors?.message?.[0] ?? 'Periksa isi pesan Anda.');
        throw new Error('JIMUN AI sedang tidak tersedia.');
    }

    if (!response.body || !response.headers.get('Content-Type')?.startsWith('application/x-ndjson')) {
        throw new Error('Format balasan tidak dikenali. Muat ulang halaman.');
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let pending = '';

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            pending += value;
            const lines = pending.split('\n');
            pending = lines.pop();

            for (const line of lines) {
                if (line) handleEvent(JSON.parse(line));
            }
        }
    } finally {
        await reader.cancel().catch(() => {});
    }
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || send.disabled) return;

    send.disabled = true;
    input.readOnly = true;
    deleteForm.querySelector('button').disabled = true;
    error.hidden = true;
    input.value = '';
    welcome.hidden = true;

    const user = appendMessage('user', message);
    const assistant = appendMessage('assistant', '');
    showStatus('Menyiapkan jawaban…');
    scrollToLatest();

    let completed = false;

    try {
        const response = await fetch(form.action, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': form.elements._token.value,
            },
            body: JSON.stringify({ message }),
        });

        await readEvents(response, (data) => {
            if (data.error) throw new Error(data.error);

            const follow = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 96;
            if (data.delta) {
                assistant.content.append(document.createTextNode(data.delta));
                showStatus('');
            }

            if (data.url) {
                assistant.content.classList.add('markdown');
                // The Laravel Markdown renderer strips raw HTML and limits allowed elements.
                assistant.content.innerHTML = data.html;
                selectConversation(data.url, data.title);
                showStatus(data.truncated ? 'Jawaban mencapai batas panjang. Anda bisa meminta kelanjutannya.' : 'Jawaban selesai.');
                completed = true;
            }

            if (follow) scrollToLatest();
        });

        if (!completed) throw new Error('Koneksi terputus. Muat ulang halaman untuk memeriksa riwayat.');
    } catch (failure) {
        if (!completed) {
            user.article.remove();
            assistant.article.remove();
            welcome.hidden = messages.childElementCount > 0;
            input.value = message;
            showStatus('');
            error.textContent = failure instanceof TypeError ? 'Koneksi bermasalah. Coba lagi.' : failure.message;
            error.hidden = false;
        }
    } finally {
        send.disabled = false;
        input.readOnly = false;
        deleteForm.querySelector('button').disabled = false;
    }
});

scrollToLatest();
