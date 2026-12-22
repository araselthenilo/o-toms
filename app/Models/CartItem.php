<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class CartItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['variant_id', 'configuration_key', 'quantity', 'is_selected'];

    protected $casts = ['is_selected' => 'boolean', 'quantity' => 'integer'];

    public function unitPrice(): int
    {
        return ($this->variant?->price ?? 0) + $this->toppings->sum(
            fn (Topping $topping): int => $topping->price * (int) $topping->pivot->getAttribute('quantity_per_portion'),
        );
    }

    /** @return BelongsTo<Cart, $this> */
    public function cart(): BelongsTo
    {
        return $this->belongsTo(Cart::class);
    }

    /** @return BelongsTo<MenuVariant, $this> */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(MenuVariant::class)->withTrashed();
    }

    /** @return BelongsToMany<Topping, $this> */
    public function toppings(): BelongsToMany
    {
        return $this->belongsToMany(Topping::class, 'cart_item_toppings')
            ->withTrashed()
            ->withPivot('quantity_per_portion');
    }
}
