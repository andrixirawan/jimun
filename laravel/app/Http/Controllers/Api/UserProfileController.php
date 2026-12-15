<?php

namespace App\Http\Controllers\Api;

use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserProfileController extends Controller
{
    use ProfileValidationRules;

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate(['name' => $this->nameRules()]);
        $user = $request->user();
        $user->update(['name' => $validated['name']]);

        return UserResource::make($user)->response()->header('Cache-Control', 'no-store');
    }
}
