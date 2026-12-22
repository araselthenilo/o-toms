<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Menu extends Model
{
    use SoftDeletes;

    public $timestamps = false;

    protected $fillable = ['category_id', 'name', 'image_path', 'is_active'];

    protected $casts = ['is_active' => 'boolean'];

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @return HasMany<MenuVariant, $this> */
    public function variants(): HasMany
    {
        return $this->hasMany(MenuVariant::class);
    }
}
