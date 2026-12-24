<?php

namespace App\Actions\Users;

use App\Jobs\DeleteProfileAvatar;
use App\Models\User;
use GuzzleHttp\Psr7\Utils;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class ProfileAvatar
{
    private const MAX_BYTES = 5 * 1024 * 1024;

    public function store(string $contents): string
    {
        $dimensions = strlen($contents) <= self::MAX_BYTES ? @getimagesizefromstring($contents) : false;

        if ($dimensions === false || ! in_array($dimensions[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)
            || max($dimensions[0], $dimensions[1]) > 4096) {
            throw $this->invalidImage();
        }

        if (! function_exists('imagewebp')) {
            throw new RuntimeException('Profile pictures require GD with WebP support.');
        }

        $image = @imagecreatefromstring($contents);
        if ($image === false) {
            throw $this->invalidImage();
        }

        if (! imageistruecolor($image)) {
            imagepalettetotruecolor($image);
        }

        $scale = min(1, 512 / max($dimensions[0], $dimensions[1]));
        if ($scale < 1) {
            $image = imagescale($image, max(1, (int) round($dimensions[0] * $scale)), max(1, (int) round($dimensions[1] * $scale)));
            if ($image === false) {
                throw $this->invalidImage();
            }
        }

        imagesavealpha($image, true);
        ob_start();
        try {
            $encoded = imagewebp($image, null, 85);
            $webp = ob_get_contents();
        } finally {
            ob_end_clean();
        }

        if (! $encoded || ! is_string($webp) || substr($webp, 8, 4) !== 'WEBP') {
            throw new RuntimeException('Could not encode the profile picture as WebP.');
        }

        $hash = hash('sha256', random_bytes(32));
        $path = 'avatars/'.substr($hash, 0, 2).'/'.substr($hash, 2, 2).'/'.$hash.'.webp';

        if (! Storage::disk('public')->put($path, $webp)) {
            throw new RuntimeException('Could not store the profile picture.');
        }

        return $path;
    }

    public function importGoogle(User $user, ?string $url): void
    {
        if ($url === null || ! preg_match('~\Ahttps://lh[0-9]+\.googleusercontent\.com/[^\s\\\\]+\z~i', $url)
            || $user->identity?->avatar_path !== null) {
            return;
        }

        $path = null;
        try {
            $response = Http::withoutRedirecting()->connectTimeout(2)->timeout(5)
                ->withOptions(['stream' => true, 'read_timeout' => 2])
                ->get($url);

            if (! $response->successful()) {
                return;
            }

            $stream = $response->toPsrResponse()->getBody();
            try {
                $contents = Utils::copyToString($stream, self::MAX_BYTES + 1);
            } finally {
                $stream->close();
            }

            $path = $this->store($contents);
            $updated = $user->identity()->whereNull('avatar_path')->update(['avatar_path' => $path]);

            if ($updated === 1) {
                return;
            }
        } catch (ValidationException) {
            // Google may return a placeholder or an unsupported image.
        } catch (Throwable $exception) {
            report($exception);
        }

        if ($path !== null) {
            rescue(fn () => (new DeleteProfileAvatar($path))->handle());
        }
    }

    public function deleteAfterCommit(string $path): void
    {
        // The queue entry commits with the profile update, so a stopped process cannot lose the cleanup.
        DeleteProfileAvatar::dispatch($path)->onConnection('database')->onQueue('avatar-cleanup')->beforeCommit();

        DB::afterCommit(fn () => rescue(fn () => (new DeleteProfileAvatar($path))->handle()));
    }

    private function invalidImage(): ValidationException
    {
        return ValidationException::withMessages(['avatar' => 'Choose a valid JPEG, PNG, or WebP image up to 5 MB and 4096 pixels per side.']);
    }
}
