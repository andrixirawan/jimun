<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string|null $phone
 * @property string|null $avatar_path
 */
#[Fillable(['phone', 'avatar_path'])]
class UserIdentity extends Model {}
