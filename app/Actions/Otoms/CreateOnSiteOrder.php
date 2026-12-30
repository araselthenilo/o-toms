<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CreateOnSiteOrder
{
    public function __construct(private BuildOrderSnapshot $snapshot) {}

    /**
     * @param  array{
     *     idempotency_key: string,
     *     fulfillment_type: string,
     *     payment_method: string,
     *     mark_as_paid: bool,
     *     customer_name?: ?string,
     *     delivery_phone?: ?string,
     *     custom_note?: ?string,
     *     items: list<array{variant_id: int, quantity: int, topping_ids?: list<int>}>
     * }  $input
     */
    public function handle(User $admin, array $input): Order
    {
        $walkIn = $this->walkInCustomer();
        $requestId = strtolower($input['idempotency_key']);

        $existing = Order::query()
            ->where('customer_user_id', $walkIn->id)
            ->where('checkout_request_id', $requestId)
            ->first();

        if ($existing) {
            return $existing;
        }

        $normalizedLines = array_map(fn (array $item): array => [
            'variant_id' => (int) $item['variant_id'],
            'quantity' => (int) $item['quantity'],
            'toppings' => array_map(
                fn (int $toppingId): array => ['id' => $toppingId, 'quantity_per_portion' => 1],
                array_values(array_unique(array_map('intval', $item['topping_ids'] ?? []))),
            ),
        ], $input['items']);

        $noteParts = [];
        $customerName = trim((string) ($input['customer_name'] ?? ''));
        if ($customerName !== '') {
            $noteParts[] = 'Pelanggan: '.$customerName;
        }
        $customNote = trim((string) ($input['custom_note'] ?? ''));
        if ($customNote !== '') {
            $noteParts[] = $customNote;
        }
        $finalNote = $noteParts === [] ? null : implode(' | ', $noteParts);

        return DB::transaction(function () use ($admin, $walkIn, $requestId, $input, $normalizedLines, $finalNote): Order {
            $existing = Order::query()
                ->where('customer_user_id', $walkIn->id)
                ->where('checkout_request_id', $requestId)
                ->lockForUpdate()
                ->first();

            if ($existing) {
                return $existing;
            }

            $snapshot = $this->snapshot->handle($normalizedLines, errorKey: 'items');
            $now = now();
            $markAsPaid = (bool) $input['mark_as_paid'];

            $order = Order::query()->create([
                'order_number' => 'OT-'.strtoupper((string) Str::ulid()),
                'checkout_request_id' => $requestId,
                'customer_user_id' => $walkIn->id,
                'created_by_admin_id' => $admin->id,
                'sales_channel' => 'on_site',
                'fulfillment_type' => $input['fulfillment_type'],
                'payment_method' => $input['payment_method'],
                'delivery_address' => null,
                'delivery_phone' => trim((string) ($input['delivery_phone'] ?? '')) ?: null,
                'custom_note' => $finalNote,
                'delivery_fee' => 0,
                'total_price' => $snapshot['total_price'],
                'order_status' => OrderStatus::AwaitingPayment,
            ]);

            foreach ($snapshot['items'] as $itemData) {
                $toppings = $itemData['toppings'];
                unset($itemData['toppings']);

                $orderItem = $order->items()->create($itemData);
                if ($toppings !== []) {
                    $orderItem->toppings()->attach($toppings);
                }
            }

            $order->statusHistory()->create([
                'from_status' => null,
                'to_status' => OrderStatus::AwaitingPayment,
                'changed_by_user_id' => $admin->id,
                'changed_at' => $now,
                'reason' => 'On-site cashier order created.',
            ]);

            if ($markAsPaid) {
                $quantities = $snapshot['variant_quantities'];
                ksort($quantities, SORT_NUMERIC);
                $variants = collect();

                foreach ($quantities as $variantId => $qty) {
                    $variant = MenuVariant::query()->whereKey($variantId)->lockForUpdate()->firstOrFail();

                    if ($variant->is_sold_out || $variant->stock_qty < $qty) {
                        throw ValidationException::withMessages([
                            'items' => 'Stok tidak mencukupi untuk salah satu varian yang dipilih.',
                        ]);
                    }

                    $variants->put($variantId, $variant);
                }

                foreach ($quantities as $variantId => $qty) {
                    /** @var MenuVariant $variant */
                    $variant = $variants->get($variantId);
                    $variant->decrement('stock_qty', $qty);
                    if ($variant->fresh()?->stock_qty === 0) {
                        $variant->update(['is_sold_out' => true]);
                    }
                }

                $order->update([
                    'paid_at' => $now,
                    'payment_verified_by_user_id' => $admin->id,
                    'order_status' => OrderStatus::Queued,
                ]);

                $order->statusHistory()->create([
                    'from_status' => OrderStatus::AwaitingPayment,
                    'to_status' => OrderStatus::Queued,
                    'changed_by_user_id' => $admin->id,
                    'changed_at' => $now,
                    'reason' => 'Paid on site ('.$input['payment_method'].').',
                ]);
            }

            Log::info('order.audit', [
                'actor_id' => $admin->id,
                'actor_name' => $admin->name,
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'action' => 'on_site_created',
                'payment_method' => $order->payment_method,
                'fulfillment_type' => $order->fulfillment_type,
                'mark_as_paid' => $markAsPaid,
                'total_price' => $order->total_price,
                'order_status' => $order->order_status->value,
            ]);

            return $order;
        }, attempts: 3);
    }

    private function walkInCustomer(): User
    {
        $walkIn = User::query()->firstOrNew(['username' => 'walk-in-customer']);

        if (! $walkIn->exists) {
            $walkIn->forceFill([
                'name' => 'Pelanggan Kasir (Walk-in)',
                'email' => 'walkin@otoms.local',
                'password' => Hash::make(Str::random(32)),
                'role' => 'customer',
                'is_active' => false,
            ])->save();
        } elseif ($walkIn->is_active || $walkIn->role !== 'customer') {
            $walkIn->forceFill([
                'role' => 'customer',
                'is_active' => false,
            ])->save();
        }

        return $walkIn;
    }
}
