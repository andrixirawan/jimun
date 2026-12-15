<?php

namespace App\Actions\Auth;

use App\Actions\Fortify\CreateNewUser;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class GoogleAccounts
{
    public function __construct(private CreateNewUser $createUser) {}

    public function resolve(string $subject, string $email, string $name, ?string $hostedDomain): User
    {
        $googleManagesEmail = str_ends_with($email, '@gmail.com') || filled($hostedDomain);

        return User::where('google_id', $subject)->first()
            ?? $this->linkOrCreateUser($name, $email, $subject, $googleManagesEmail);
    }

    public function attach(User $user, string $subject): ?User
    {
        try {
            return DB::transaction(function () use ($user, $subject): ?User {
                $account = User::whereKey($user->id)->lockForUpdate()->first();

                if (! $account || $account->email !== $user->email || ! $account->hasVerifiedEmail()
                    || ($account->google_id !== null && $account->google_id !== $subject)) {
                    return null;
                }

                if ($account->google_id === null) {
                    $account->google_id = $subject;
                    $account->save();
                }

                return $account;
            }, 3);
        } catch (UniqueConstraintViolationException) {
            return null;
        }
    }

    private function linkOrCreateUser(string $name, string $email, string $subject, bool $googleManagesEmail): User
    {
        $matches = User::whereRaw('lower(email) = ?', [$email])->limit(2)->get();
        $user = $matches->first();

        if ($user) {
            if (! $googleManagesEmail || $matches->count() !== 1 || Str::lower($user->email) !== $email) {
                throw $this->failure('Sign in with your password or passkey, then choose Connect Google under Settings → Security.');
            }

            if (! $user->hasVerifiedEmail()) {
                throw $this->failure('Verify your JIMUN email before connecting Google. If you need to recover access, choose Set or reset password.');
            }

            return $this->attach($user, $subject)
                ?? throw $this->failure('Google could not be connected to this account. Review your Google connection under Settings → Security.');
        }

        try {
            $user = DB::transaction(function () use ($name, $email, $subject, $googleManagesEmail): User {
                $password = Str::password(64);
                $user = $this->createUser->create([
                    'name' => Str::limit(trim($name) ?: $email, 255, ''),
                    'email' => $email,
                    'password' => $password,
                    'password_confirmation' => $password,
                ]);

                $user->google_id = $subject;

                if ($googleManagesEmail) {
                    $user->markEmailAsVerified();
                } else {
                    $user->save();
                }

                return $user;
            }, 3);
        } catch (UniqueConstraintViolationException|ValidationException) {
            return User::where('google_id', $subject)->first()
                ?? throw $this->failure('Google sign-in could not be completed. Try again or connect Google under Settings → Security.');
        }

        event(new Registered($user));

        return $user;
    }

    private function failure(string $message): ValidationException
    {
        return ValidationException::withMessages(['google' => $message]);
    }
}
