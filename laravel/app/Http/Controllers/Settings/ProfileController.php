<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Users\ProfileAvatar;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Jobs\DeleteProfileAvatar;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'phone' => fn () => $request->user()->identity?->phone,
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request, ProfileAvatar $avatars): RedirectResponse
    {
        $avatar = $request->file('avatar');
        $path = $avatar ? $avatars->store($avatar->getContent()) : null;

        try {
            DB::transaction(function () use ($request, $avatars, $path): void {
                $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
                $user->fill($request->safe()->only(['name', 'email']));
                if ($user->isDirty('email')) {
                    $user->email_verified_at = null;
                }
                $user->save();

                $identity = $user->identity()->lockForUpdate()->firstOrCreate();
                $identity->fill($request->safe()->only(['phone']));
                if ($path !== null) {
                    $previous = $identity->avatar_path;
                    $identity->avatar_path = $path;
                    if ($previous !== null) {
                        $avatars->deleteAfterCommit($previous);
                    }
                }
                $identity->save();
            }, 3);
        } catch (Throwable $exception) {
            if ($path !== null) {
                rescue(fn () => (new DeleteProfileAvatar($path))->handle());
            }

            throw $exception;
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request, ProfileAvatar $avatars): RedirectResponse
    {
        DB::transaction(function () use ($request, $avatars): void {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $path = $user->identity()->lockForUpdate()->first()?->avatar_path;
            $user->delete();
            if ($path !== null) {
                $avatars->deleteAfterCommit($path);
            }
        }, 3);

        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
