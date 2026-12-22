<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class OrderItem extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'variant_id', 'menu_name_at_order', 'size_at_order', 'quantity', 'unit_price', 'subtotal_price',
    ];

    protected $casts = ['quantity' => 'integer', 'unit_price' => 'integer', 'subtotal_price' => 'integer'];

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<MenuVariant, $this> */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(MenuVariant::class)->withTrashed();
    }

    /** @return BelongsToMany<Topping, $this> */
    public function toppings(): BelongsToMany
    {
        return $this->belongsToMany(Topping::class, 'order_item_toppings')
            ->withTrashed()
            ->withPivot('topping_name_at_order', 'quantity_per_portion', 'unit_price_at_order');
    }
}
