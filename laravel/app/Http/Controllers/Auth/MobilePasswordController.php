<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Auth\MobileSignIn;
use App\Actions\Auth\MobileTokens;
use App\Actions\Fortify\CreateNewUser;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\SessionGuard;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Features;

class MobilePasswordController extends Controller
{
    public function login(Request $request, MobileSignIn $signIn): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:4096'],
        ]);

        $guard = Auth::guard(config('fortify.guard'));
        abort_unless($guard instanceof SessionGuard, 503);
        abort_unless($guard->validate($credentials), 401, 'Email atau kata sandi keliru.');

        $user = $guard->getLastAttempted();
        abort_unless($user instanceof User, 401, 'Email atau kata sandi keliru.');

        if (config('hashing.rehash_on_login', true)) {
            $guard->getProvider()->rehashPasswordIfRequired($user, $credentials);
        }

        return $signIn->start($user, $request);
    }

    public function register(Request $request, CreateNewUser $createUser, MobileTokens $tokens): JsonResponse
    {
        abort_unless(Features::enabled(Features::registration()), 404);
        $input = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:72', 'not_regex:/\x00/'],
            'password_confirmation' => ['required', 'string', 'max:72'],
        ]);
        $input['email'] = Str::lower($input['email']);
        if (config('hashing.driver') === 'bcrypt' && strlen($input['password']) > 72) {
            throw ValidationException::withMessages(['password' => 'Kata sandi melebihi batas panjang.']);
        }

        try {
            $user = $createUser->create($input);
        } catch (UniqueConstraintViolationException $exception) {
            if (! User::whereEmail($input['email'])->exists()) {
                throw $exception;
            }

            throw ValidationException::withMessages(['email' => 'Email ini sudah terdaftar.']);
        }

        $issued = $tokens->issue($user);
        rescue(fn () => event(new Registered($user)));

        return response()->json($issued, 201)->header('Cache-Control', 'no-store');
    }

    public function twoFactor(Request $request, TwoFactorAuthenticationProvider $provider, MobileSignIn $signIn): JsonResponse
    {
        return $signIn->verify($request, $provider);
    }
}
