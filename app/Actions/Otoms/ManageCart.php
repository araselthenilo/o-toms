<?php

namespace App\Actions\Otoms;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuVariant;
use App\Models\Topping;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ManageCart
{
    public function forCustomer(User $customer): Cart
    {
        return Cart::query()->firstOrCreate(['customer_user_id' => $customer->id]);
    }

    /**
     * @param  list<int>  $toppingIds
     */
    public function add(User $customer, int $variantId, int $quantity, array $toppingIds): CartItem
    {
        $cart = $this->forCustomer($customer);

        return DB::transaction(function () use ($cart, $variantId, $quantity, $toppingIds): CartItem {
            $cart = Cart::query()->whereKey($cart->getKey())->lockForUpdate()->firstOrFail();
            $variant = MenuVariant::query()->with('menu')->findOrFail($variantId);
            $toppings = Topping::query()->whereIn('id', $toppingIds)->where('is_active', true)->pluck('id')->sort()->values();

            if (! $variant->menu || $variant->menu->trashed() || ! $variant->menu->is_active || $variant->is_sold_out || $variant->stock_qty < 1) {
                throw ValidationException::withMessages(['cart' => 'That size is currently sold out.']);
            }

            if ($toppings->count() !== count($toppingIds)) {
                throw ValidationException::withMessages(['cart' => 'One of those toppings is no longer available.']);
            }

            // Include the per-portion quantity in the signature even though the first UI selects each topping once.
            $configuration = $toppings->map(fn (int $id): string => $id.':1')->implode(',');
            $key = hash('sha256', $configuration, binary: true);
            $line = $cart->items()->where('variant_id', $variantId)->where('configuration_key', $key)->first();
            $newQuantity = $quantity + ($line->quantity ?? 0);

            if ($newQuantity > 99 || $newQuantity > $variant->stock_qty) {
                throw ValidationException::withMessages(['cart' => 'Choose fewer portions for this size.']);
            }

            if ($line) {
                $line->update(['quantity' => $newQuantity, 'is_selected' => true]);

                return $line;
            }

            $line = $cart->items()->create([
                'variant_id' => $variantId,
                'quantity' => $newQuantity,
                'configuration_key' => $key,
            ]);
            $line->toppings()->attach($toppings->all(), ['quantity_per_portion' => 1]);

            return $line;
        }, attempts: 3);
    }

    public function change(User $customer, int $lineId, int $quantity, bool $selected): void
    {
        $cart = $this->forCustomer($customer);

        DB::transaction(function () use ($cart, $lineId, $quantity, $selected): void {
            $cart = Cart::query()->whereKey($cart->getKey())->lockForUpdate()->firstOrFail();
            $line = $cart->items()->findOrFail($lineId);

            if ($quantity === 0) {
                $line->delete();

                return;
            }

            $line->update(['quantity' => $quantity, 'is_selected' => $selected]);
        }, attempts: 3);
    }
}
