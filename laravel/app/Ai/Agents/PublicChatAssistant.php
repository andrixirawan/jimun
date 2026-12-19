<?php

namespace App\Ai\Agents;

use Laravel\Ai\Attributes\MaxTokens;
use Laravel\Ai\Attributes\Provider;
use Laravel\Ai\Attributes\Timeout;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Contracts\HasProviderOptions;
use Laravel\Ai\Enums\Lab;
use Laravel\Ai\Messages\Message;
use Laravel\Ai\Promptable;

#[Provider(Lab::OpenAI)]
#[MaxTokens(2048)]
#[Timeout(45)]
class PublicChatAssistant implements Agent, Conversational, HasProviderOptions
{
    use Promptable;

    /** @param list<array{role: string, content: string}> $history */
    public function __construct(private array $history, private string $visitor) {}

    public function instructions(): string
    {
        return 'Kamu adalah JIMUN AI, asisten publik. Jawab dalam bahasa pengguna dengan jelas dan praktis. '
            .'Gunakan Markdown untuk bagian, daftar, dan contoh kode bila membantu. '
            .'Sampaikan ketidakpastian dan jangan mengarang sumber atau mengklaim telah melakukan tindakan di luar chat. '
            .'Tolak permintaan yang memfasilitasi bahaya nyata dan bantu dengan alternatif yang aman.';
    }

    public function messages(): iterable
    {
        return array_map(Message::tryFrom(...), $this->history);
    }

    public function providerOptions(Lab|string $provider): array
    {
        $options = [
            'store' => false,
            'safety_identifier' => $this->visitor,
        ];

        if (config('public-chat.model') === 'gpt-6-luna') {
            $options['reasoning'] = ['effort' => 'none'];
        }

        return $options;
    }
}
