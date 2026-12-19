import {
    ArrowLeftIcon,
    ArrowUpIcon,
    AudioLinesIcon,
    BookOpenIcon,
    CheckIcon,
    ClipboardIcon,
    ListChecksIcon,
    MailIcon,
    MessageSquareIcon,
    MoonIcon,
    PanelLeftIcon,
    PlusIcon,
    SparklesIcon,
    SunIcon,
    Trash2Icon,
} from 'lucide-react';
import { memo, StrictMode, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { Button } from '@/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
} from '@/components/ui/empty';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupTextarea,
} from '@/components/ui/input-group';
import {
    Message,
    MessageAvatar,
    MessageContent,
    MessageFooter,
    MessageHeader,
} from '@/components/ui/message';
import {
    MessageScroller,
    MessageScrollerButton,
    MessageScrollerContent,
    MessageScrollerItem,
    MessageScrollerProvider,
    MessageScrollerViewport,
} from '@/components/ui/message-scroller';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { initializeTheme, useAppearance } from '@/hooks/use-appearance';
import { home } from '@/routes';
import { destroy, index, show, store } from '@/routes/public-chat';

type ChatMessage = {
    role: 'user' | 'assistant';
    content: string;
    html: string | null;
};

type Conversation = { id: string; title: string };

type ChatProps = {
    conversations: Conversation[];
    selected: string | null;
    messages: ChatMessage[];
    available: boolean;
    retentionDays: number;
    csrfToken: string;
};

type ChatEvent =
    | { status: 'waiting' }
    | { delta: string }
    | { error: string }
    | { id: string; title: string; html: string; truncated: boolean };

const replyStatus = {
    idle: '',
    waiting: 'Menyiapkan jawaban…',
    complete: 'Jawaban selesai.',
    truncated:
        'Jawaban mencapai batas panjang. Anda bisa meminta kelanjutannya.',
};

const suggestions = [
    {
        icon: MailIcon,
        title: 'Tulis email',
        detail: 'Susun pesan yang tepat',
        message: 'Bantu saya menyusun email tindak lanjut yang sopan.',
    },
    {
        icon: BookOpenIcon,
        title: 'Pahami konsep',
        detail: 'Belajar lewat contoh',
        message: 'Jelaskan cara kerja AI dengan contoh sehari-hari.',
    },
    {
        icon: ListChecksIcon,
        title: 'Buat rencana',
        detail: 'Ubah ide jadi langkah',
        message:
            'Buat rencana belajar pemrograman untuk pemula selama tujuh hari.',
    },
];

function ChatBrand() {
    return (
        <a href={index.url()} className="flex w-fit items-center gap-2.5">
            <span className="chat-brand grid size-8 shrink-0 place-items-center rounded-[0.65rem]">
                <AudioLinesIcon className="size-[1.05rem]" aria-hidden />
            </span>
            <span className="text-base font-semibold tracking-tight">
                JIMUN AI
            </span>
        </a>
    );
}

function ChatHistory({
    conversations,
    selected,
}: {
    conversations: Conversation[];
    selected: string | null;
}) {
    return (
        <div className="flex min-h-0 flex-1 flex-col gap-6">
            <Button asChild className="w-full justify-start" variant="outline">
                <a href={index.url()}>
                    <PlusIcon data-icon="inline-start" />
                    Chat baru
                </a>
            </Button>
            <nav
                aria-label="Riwayat percakapan"
                className="flex min-h-0 flex-1 flex-col gap-2"
            >
                <h2 className="px-2 text-xs font-semibold text-muted-foreground">
                    Riwayat
                </h2>
                {conversations.length === 0 ? (
                    <p className="px-2 text-sm text-muted-foreground">
                        Belum ada percakapan.
                    </p>
                ) : (
                    <ul className="flex min-h-0 flex-col gap-0.5 overflow-auto p-0.5">
                        {conversations.map(({ id, title }) => (
                            <li key={id} className="min-w-0">
                                <Button
                                    asChild
                                    className="w-full justify-start overflow-hidden"
                                    variant={
                                        selected === id ? 'secondary' : 'ghost'
                                    }
                                >
                                    <a
                                        href={show.url(id)}
                                        aria-current={
                                            selected === id ? 'page' : undefined
                                        }
                                        title={title}
                                    >
                                        <MessageSquareIcon data-icon="inline-start" />
                                        <span className="truncate">
                                            {title}
                                        </span>
                                    </a>
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </nav>
            <Button asChild className="w-full justify-start" variant="ghost">
                <a href={home.url()}>
                    <ArrowLeftIcon data-icon="inline-start" />
                    Beranda JIMUN
                </a>
            </Button>
        </div>
    );
}

function DeleteChat({
    id,
    token,
    disabled,
}: {
    id: string;
    token: string;
    disabled: boolean;
}) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Hapus chat"
                    disabled={disabled}
                >
                    <Trash2Icon aria-hidden />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Hapus percakapan?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Riwayat chat ini akan dihapus secara permanen.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <form {...destroy.form(id)}>
                        <input name="_token" type="hidden" value={token} />
                        <Button
                            type="submit"
                            variant="destructive"
                            className="w-full"
                        >
                            Hapus chat
                        </Button>
                    </form>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function ChatStarter({
    available,
    onSelect,
}: {
    available: boolean;
    onSelect: (text: string) => void;
}) {
    return (
        <Empty className="mx-auto w-full max-w-2xl flex-none gap-7 p-0">
            <EmptyHeader className="max-w-none gap-3">
                <EmptyMedia
                    className="chat-brand size-14 rounded-2xl"
                    variant="icon"
                >
                    <SparklesIcon aria-hidden />
                </EmptyMedia>
                <h1 className="text-3xl leading-tight font-semibold tracking-[-0.05em] text-balance sm:text-5xl">
                    Apa yang bisa saya bantu?
                </h1>
                {available && (
                    <EmptyDescription className="text-base">
                        Mulai dengan pertanyaan atau pilih salah satu ide
                        berikut.
                    </EmptyDescription>
                )}
            </EmptyHeader>
            {available && (
                <EmptyContent className="grid w-full max-w-none grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {suggestions.map(
                        ({ icon: Icon, title, detail, message }) => (
                            <Button
                                key={title}
                                variant="outline"
                                type="button"
                                className="h-auto gap-2.5 px-3.5 py-3 text-left sm:flex-col sm:items-start"
                                onClick={() => onSelect(message)}
                            >
                                <Icon data-icon="inline-start" />
                                <span className="flex flex-1 flex-col gap-0.5">
                                    <span>{title}</span>
                                    <span className="text-xs font-normal text-muted-foreground">
                                        {detail}
                                    </span>
                                </span>
                            </Button>
                        ),
                    )}
                </EmptyContent>
            )}
        </Empty>
    );
}

const ChatRow = memo(function ChatRow({ message }: { message: ChatMessage }) {
    const [copied, setCopied] = useState(false);
    const [copyFailed, setCopyFailed] = useState(false);
    const user = message.role === 'user';
    const align = user ? 'end' : 'start';

    async function copy() {
        try {
            await navigator.clipboard.writeText(message.content);
            setCopied(true);
            setCopyFailed(false);
        } catch {
            setCopyFailed(true);
        }
    }

    return (
        <Message align={align} className="min-w-0">
            {!user && (
                <MessageAvatar className="chat-brand grid size-8 place-items-center self-start rounded-lg group-has-data-[slot=message-footer]/message:translate-y-0">
                    <SparklesIcon className="size-4" aria-hidden />
                </MessageAvatar>
            )}
            <MessageContent
                className={
                    user ? 'max-w-[88%] sm:max-w-[78%]' : 'max-w-full min-w-0'
                }
            >
                <MessageHeader
                    className={user ? 'sr-only' : 'text-sm font-semibold'}
                >
                    {user ? 'Anda' : 'JIMUN AI'}
                </MessageHeader>
                <Bubble
                    align={align}
                    variant={user ? 'secondary' : 'ghost'}
                    className="max-w-full min-w-0"
                >
                    <BubbleContent
                        className={user ? 'px-4 py-2.5' : 'px-0 py-1'}
                    >
                        {message.html !== null ? (
                            // The Laravel renderer strips raw HTML and allowlists Markdown elements.
                            <div
                                className="chat-markdown"
                                dangerouslySetInnerHTML={{
                                    __html: message.html,
                                }}
                            />
                        ) : message.content ? (
                            <div className="text-[0.95rem] leading-relaxed wrap-anywhere whitespace-pre-wrap">
                                {message.content}
                            </div>
                        ) : (
                            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                                <Spinner aria-hidden />
                                Menyiapkan jawaban…
                            </span>
                        )}
                    </BubbleContent>
                </Bubble>
                {!user && message.html !== null && (
                    <MessageFooter>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={
                                copied ? 'Balasan tersalin' : 'Salin balasan'
                            }
                            title={
                                copied ? 'Balasan tersalin' : 'Salin balasan'
                            }
                            onClick={() => void copy()}
                        >
                            {copied ? <CheckIcon /> : <ClipboardIcon />}
                        </Button>
                        {copyFailed && (
                            <span role="status">
                                Balasan belum berhasil disalin.
                            </span>
                        )}
                    </MessageFooter>
                )}
            </MessageContent>
        </Message>
    );
});

async function readReply(response: Response, onDelta: (delta: string) => void) {
    if (!response.ok) {
        if (response.status === 403 || response.status === 419)
            throw new Error('Sesi berakhir. Muat ulang halaman.');
        if (response.status === 404)
            throw new Error('Percakapan sudah tidak tersedia.');
        if (response.status === 429)
            throw new Error('Terlalu banyak pesan. Coba lagi nanti.');
        if (response.status === 422) throw new Error('Periksa isi pesan Anda.');
        throw new Error('JIMUN AI sedang tidak tersedia.');
    }

    if (
        !response.body ||
        !response.headers
            .get('content-type')
            ?.startsWith('application/x-ndjson')
    ) {
        throw new Error('Format balasan tidak dikenali. Muat ulang halaman.');
    }

    const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
    let buffer = '';

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += value;
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines) {
                if (!line) continue;
                const event = JSON.parse(line) as ChatEvent;
                if ('error' in event) throw new Error(event.error);
                if ('delta' in event) onDelta(event.delta);
                if ('id' in event) return event;
            }
        }
    } finally {
        await reader.cancel().catch(() => undefined);
    }

    throw new Error('Koneksi terputus. Muat ulang untuk memeriksa riwayat.');
}

function PublicChat(props: ChatProps) {
    const [conversations, setConversations] = useState(props.conversations);
    const [selected, setSelected] = useState(props.selected);
    const [messages, setMessages] = useState(props.messages);
    const [draft, setDraft] = useState('');
    const [pending, setPending] = useState<{
        question: string;
        answer: string;
    } | null>(null);
    const [error, setError] = useState('');
    const [status, setStatus] = useState<keyof typeof replyStatus>('idle');
    const input = useRef<HTMLTextAreaElement>(null);
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';
    const active = conversations.find(({ id }) => id === selected);
    const visibleMessages: ChatMessage[] =
        pending === null
            ? messages
            : [
                  ...messages,
                  { role: 'user', content: pending.question, html: null },
                  { role: 'assistant', content: pending.answer, html: null },
              ];

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const question = draft.trim();
        if (!props.available || pending || !question) return;

        setPending({ question, answer: '' });
        setDraft('');
        setError('');
        setStatus('waiting');

        let answer = '';

        try {
            const response = await fetch(store.url(selected ?? undefined), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': props.csrfToken,
                },
                body: JSON.stringify({ message: question }),
            });

            const reply = await readReply(response, (delta) => {
                answer += delta;
                setPending({ question, answer });
            });

            setMessages((previous) => [
                ...previous,
                { role: 'user', content: question, html: null },
                { role: 'assistant', content: answer, html: reply.html },
            ]);
            setSelected(reply.id);
            setConversations((previous) => [
                { id: reply.id, title: reply.title },
                ...previous.filter(({ id }) => id !== reply.id),
            ]);
            setStatus(reply.truncated ? 'truncated' : 'complete');
            window.history.replaceState(null, '', show.url(reply.id));
        } catch (failure) {
            setDraft(question);
            setError(
                failure instanceof Error && !(failure instanceof TypeError)
                    ? failure.message
                    : 'Koneksi bermasalah. Coba lagi.',
            );
            setStatus('idle');
        } finally {
            setPending(null);
        }
    }

    function onInputKey(event: KeyboardEvent<HTMLTextAreaElement>) {
        if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing &&
            window.matchMedia('(pointer: fine)').matches
        ) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
        }
    }

    return (
        <div className="flex h-dvh min-w-0 overflow-hidden">
            <aside
                className="hidden w-64 shrink-0 flex-col gap-7 border-r border-sidebar-border bg-sidebar px-4 py-5 text-sidebar-foreground md:flex"
                aria-label="Menu JIMUN AI"
            >
                <div className="px-1">
                    <ChatBrand />
                </div>
                <ChatHistory
                    conversations={conversations}
                    selected={selected}
                />
            </aside>
            <main className="flex min-w-0 flex-1 flex-col">
                <header className="flex min-h-14 shrink-0 items-center gap-2.5 border-b px-3.5 sm:px-6">
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="md:hidden"
                                aria-label="Buka riwayat"
                            >
                                <PanelLeftIcon aria-hidden />
                            </Button>
                        </SheetTrigger>
                        <SheetContent
                            side="left"
                            className="w-72 max-w-[90vw] gap-6 bg-sidebar px-4 py-5 text-sidebar-foreground"
                        >
                            <SheetHeader className="p-0 pr-10">
                                <SheetTitle>
                                    <ChatBrand />
                                </SheetTitle>
                                <SheetDescription className="sr-only">
                                    Buat chat baru atau buka riwayat percakapan.
                                </SheetDescription>
                            </SheetHeader>
                            <ChatHistory
                                conversations={conversations}
                                selected={selected}
                            />
                        </SheetContent>
                    </Sheet>
                    <div className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {active?.title ?? (
                            <>
                                <span className="md:hidden">JIMUN AI</span>
                                <span className="hidden md:inline">
                                    Chat baru
                                </span>
                            </>
                        )}
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={
                            dark ? 'Gunakan tema terang' : 'Gunakan tema gelap'
                        }
                        onClick={() =>
                            updateAppearance(dark ? 'light' : 'dark')
                        }
                    >
                        {dark ? (
                            <SunIcon aria-hidden />
                        ) : (
                            <MoonIcon aria-hidden />
                        )}
                    </Button>
                    {selected && (
                        <DeleteChat
                            id={selected}
                            token={props.csrfToken}
                            disabled={pending !== null}
                        />
                    )}
                </header>

                {visibleMessages.length === 0 ? (
                    <div className="chat-welcome flex min-h-0 flex-1 flex-col overflow-auto px-4 py-5 sm:px-8">
                        <div className="my-auto">
                            <ChatStarter
                                available={props.available}
                                onSelect={(text) => {
                                    setDraft(text);
                                    input.current?.focus();
                                }}
                            />
                        </div>
                    </div>
                ) : (
                    <MessageScrollerProvider
                        autoScroll
                        defaultScrollPosition="end"
                    >
                        <MessageScroller className="min-h-0 flex-1">
                            <MessageScrollerViewport
                                aria-label="Percakapan"
                                tabIndex={0}
                            >
                                <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-6 sm:px-8 sm:py-8">
                                    {visibleMessages.map(
                                        (message, position) => (
                                            <MessageScrollerItem
                                                key={position}
                                                messageId={String(position)}
                                                scrollAnchor={
                                                    message.role === 'user'
                                                }
                                            >
                                                <ChatRow message={message} />
                                            </MessageScrollerItem>
                                        ),
                                    )}
                                </MessageScrollerContent>
                            </MessageScrollerViewport>
                            <MessageScrollerButton aria-label="Ke balasan terbaru" />
                        </MessageScroller>
                    </MessageScrollerProvider>
                )}

                <footer className="chat-footer shrink-0 bg-background px-4 pt-2 sm:px-8">
                    <div className="mx-auto flex w-full max-w-[44rem] flex-col gap-2.5">
                        {error && (
                            <Alert variant="destructive">
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}
                        {!props.available && (
                            <Alert>
                                <AlertDescription>
                                    JIMUN AI belum siap menerima pesan.
                                </AlertDescription>
                            </Alert>
                        )}
                        <p role="status" className="sr-only">
                            {replyStatus[status]}
                        </p>
                        {status === 'truncated' && (
                            <p className="text-xs text-muted-foreground">
                                {replyStatus[status]}
                            </p>
                        )}
                        <form onSubmit={(event) => void submit(event)}>
                            <FieldGroup>
                                <Field
                                    data-disabled={!props.available}
                                    data-invalid={Boolean(error)}
                                >
                                    <FieldLabel
                                        htmlFor="chat-message"
                                        className="sr-only"
                                    >
                                        Pesan untuk JIMUN AI
                                    </FieldLabel>
                                    <InputGroup className="rounded-2xl shadow-sm">
                                        <InputGroupTextarea
                                            ref={input}
                                            id="chat-message"
                                            name="message"
                                            placeholder="Tulis pesan Anda…"
                                            rows={2}
                                            maxLength={3000}
                                            required
                                            disabled={!props.available}
                                            readOnly={pending !== null}
                                            aria-describedby="chat-privacy"
                                            aria-invalid={Boolean(error)}
                                            className="max-h-[22dvh] px-4 pt-3 text-base"
                                            value={draft}
                                            onChange={(event) =>
                                                setDraft(event.target.value)
                                            }
                                            onKeyDown={onInputKey}
                                        />
                                        <InputGroupAddon
                                            align="block-end"
                                            className="justify-end px-2.5 pb-2.5"
                                        >
                                            <InputGroupButton
                                                type="submit"
                                                variant="default"
                                                size="icon-sm"
                                                aria-label="Kirim pesan"
                                                disabled={
                                                    !props.available ||
                                                    pending !== null ||
                                                    !draft.trim()
                                                }
                                            >
                                                {pending ? (
                                                    <Spinner data-icon="inline-start" />
                                                ) : (
                                                    <ArrowUpIcon aria-hidden />
                                                )}
                                            </InputGroupButton>
                                        </InputGroupAddon>
                                    </InputGroup>
                                </Field>
                            </FieldGroup>
                        </form>
                        <p
                            id="chat-privacy"
                            className="text-center text-[0.7rem] leading-relaxed text-muted-foreground"
                        >
                            Pesan dikirim ke OpenAI. Hindari data sensitif.
                            Riwayat dihapus setelah {props.retentionDays} hari
                            tanpa aktivitas.
                        </p>
                    </div>
                </footer>
            </main>
        </div>
    );
}

const root = document.querySelector<HTMLElement>('#public-chat-root');
if (root?.dataset.chat) {
    initializeTheme();
    const chat = JSON.parse(root.dataset.chat) as ChatProps;
    root.removeAttribute('data-chat');
    createRoot(root).render(
        <StrictMode>
            <PublicChat {...chat} />
        </StrictMode>,
    );
}
