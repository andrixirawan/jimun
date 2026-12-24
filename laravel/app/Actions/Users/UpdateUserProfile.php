<?php

namespace App\Actions\Users;

use App\Jobs\DeleteProfileAvatar;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Throwable;

class UpdateUserProfile
{
    public function __construct(private ProfileAvatar $avatars) {}

    /** @param array<string, mixed> $input */
    public function handle(User $account, array $input, ?UploadedFile $avatar): User
    {
        $path = $avatar ? $this->avatars->store($avatar->getContent()) : null;

        try {
            return DB::transaction(function () use ($account, $input, $path): User {
                $user = User::query()->lockForUpdate()->findOrFail($account->id);
                $user->fill(Arr::only($input, ['name', 'email']));
                if ($user->isDirty('email')) {
                    $user->email_verified_at = null;
                }
                $user->save();

                $identity = $user->identity()->lockForUpdate()->firstOrCreate();
                $identity->fill(Arr::only($input, ['phone']));
                if ($path !== null) {
                    $previous = $identity->avatar_path;
                    $identity->avatar_path = $path;
                    if ($previous !== null) {
                        $this->avatars->deleteAfterCommit($previous);
                    }
                }
                $identity->save();

                return $user->setRelation('identity', $identity);
            }, 3);
        } catch (Throwable $exception) {
            if ($path !== null) {
                rescue(fn () => (new DeleteProfileAvatar($path))->handle());
            }

            throw $exception;
        }
    }
}
