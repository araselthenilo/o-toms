<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Pivot;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property-read Pivot $pivot Available when loaded through a cart or order item.
 */
class Topping extends Model
{
    use SoftDeletes;

    public $timestamps = false;

    protected $fillable = ['name', 'price', 'image_path', 'is_active'];

    protected $casts = ['is_active' => 'boolean', 'price' => 'integer'];
}
