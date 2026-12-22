<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class MenuVariant extends Model
{
    use SoftDeletes;

    public $timestamps = false;

    protected $fillable = ['menu_id', 'size', 'price', 'stock_qty', 'is_sold_out'];

    protected $casts = ['is_sold_out' => 'boolean', 'price' => 'integer', 'stock_qty' => 'integer'];

    /** @return BelongsTo<Menu, $this> */
    public function menu(): BelongsTo
    {
        return $this->belongsTo(Menu::class);
    }
}
