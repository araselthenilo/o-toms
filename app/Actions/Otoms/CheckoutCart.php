<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutCart
{
    public function __construct(private ManageCart $carts) {}

    /**
     * @param  array{request_id: string, line_ids?: list<int>, fulfillment_type: string, delivery_address?: ?string, delivery_phone?: ?string, custom_note?: ?string}  $input
     */
    public function handle(User $customer, array $input): Order
    {
        $cart = $this->carts->forCustomer($customer);

        return DB::transaction(function () use ($cart, $customer, $input): Order {
            $cart = Cart::query()->whereKey($cart->getKey())->lockForUpdate()->firstOrFail();
            $requestId = strtolower($input['request_id']);
            $existing = Order::query()
                ->where('customer_user_id', $customer->id)
                ->where('checkout_request_id', $requestId)
                ->first();

            if ($existing) {
                return $existing;
            }

            $ids = $input['line_ids'] ?? [];
            $lines = $cart->items()
                ->whereIn('id', $ids)
                ->with(['variant' => fn ($q) => $q->withTrashed()->with(['menu' => fn ($m) => $m->withTrashed()]), 'toppings'])
                ->orderBy('id')
                ->get();

            if ($lines->isEmpty() || $lines->count() !== count($ids)) {
                throw ValidationException::withMessages(['cart' => 'Select items that are still in your cart.']);
            }

            foreach ($lines->groupBy('variant_id') as $items) {
                $variant = $items->firstOrFail()->variant;
                if (! $variant || $variant->trashed() || ! $variant->menu || $variant->menu->trashed() || ! $variant->menu->is_active || $variant->is_sold_out || $variant->stock_qty < $items->sum('quantity')) {
                    throw ValidationException::withMessages(['cart' => 'There are too few portions available for one of the sizes selected.']);
                }
            }

            $snapshots = $lines->map(function (CartItem $line): array {
                if ($line->toppings->contains(fn ($topping) => $topping->trashed() || ! $topping->is_active)) {
                    throw ValidationException::withMessages(['cart' => 'One of the selected toppings is no longer available.']);
                }

                $variant = $line->variant;

                return [
                    'variant_id' => $variant->id,
                    'menu_name_at_order' => $variant->menu->name,
                    'size_at_order' => $variant->size,
                    'quantity' => $line->quantity,
                    'unit_price' => $variant->price,
                    'subtotal_price' => $line->quantity * $line->unitPrice(),
                ];
            });

            $isDelivery = $input['fulfillment_type'] === 'delivery';
            $order = Order::query()->create([
                'order_number' => 'OT-'.strtoupper((string) Str::ulid()),
                'checkout_request_id' => $requestId,
                'customer_user_id' => $customer->id,
                'sales_channel' => 'online',
                'fulfillment_type' => $input['fulfillment_type'],
                'delivery_address' => $isDelivery ? ($input['delivery_address'] ?? null) : null,
                'delivery_phone' => $isDelivery ? ($input['delivery_phone'] ?? null) : null,
                'custom_note' => $input['custom_note'] ?? null,
                'delivery_fee' => 0,
                'total_price' => $snapshots->sum('subtotal_price'),
                'order_status' => OrderStatus::AwaitingPayment,
            ]);

            foreach ($lines as $index => $line) {
                $item = $order->items()->create($snapshots[$index]);

                $item->toppings()->attach($line->toppings->keyBy('id')->map(fn ($topping): array => [
                    'topping_name_at_order' => $topping->name,
                    'quantity_per_portion' => (int) $topping->pivot->getAttribute('quantity_per_portion'),
                    'unit_price_at_order' => $topping->price,
                ])->all());
            }

            $order->statusHistory()->create([
                'to_status' => OrderStatus::AwaitingPayment,
                'changed_by_user_id' => $customer->id,
                'changed_at' => now(),
            ]);
            $cart->items()->whereIn('id', $ids)->delete();

            return $order;
        }, attempts: 3);
    }
}
