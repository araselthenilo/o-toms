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
    public function __construct(
        private ManageCart $carts,
        private BuildOrderSnapshot $snapshot,
    ) {}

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

            $normalizedLines = $lines->map(fn (CartItem $line): array => [
                'variant_id' => $line->variant_id,
                'quantity' => $line->quantity,
                'toppings' => $line->toppings->map(fn ($topping): array => [
                    'id' => (int) $topping->id,
                    'quantity_per_portion' => (int) $topping->pivot->getAttribute('quantity_per_portion'),
                ])->values()->all(),
            ])->values()->all();

            $built = $this->snapshot->handle($normalizedLines, errorKey: 'cart');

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
                'total_price' => $built['total_price'],
                'order_status' => OrderStatus::AwaitingPayment,
            ]);

            foreach ($built['items'] as $itemData) {
                $toppings = $itemData['toppings'];
                unset($itemData['toppings']);

                $item = $order->items()->create($itemData);

                if ($toppings !== []) {
                    $item->toppings()->attach($toppings);
                }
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
