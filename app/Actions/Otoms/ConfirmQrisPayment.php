<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ConfirmQrisPayment
{
    public function handle(User $admin, Order $order, int $receivedAmount): Order
    {
        return DB::transaction(function () use ($admin, $order, $receivedAmount): Order {
            $order = Order::query()->whereKey($order->getKey())->lockForUpdate()->firstOrFail();

            if ($order->paid_at !== null) {
                return $order;
            }

            if ($order->order_status !== OrderStatus::AwaitingPayment || $receivedAmount !== $order->total_price) {
                throw ValidationException::withMessages(['payment' => 'Confirm only a pending order whose exact total was received.']);
            }

            $quantities = $order->items()
                ->get(['variant_id', 'quantity'])
                ->groupBy('variant_id')
                ->map(fn ($items) => $items->sum('quantity'))
                ->sortKeys(SORT_NUMERIC);
            $variants = collect();

            // Primary-key locking reads in the same order across confirmations avoid lock-order inversions.
            foreach ($quantities as $variantId => $quantity) {
                $variant = MenuVariant::query()->whereKey($variantId)->lockForUpdate()->firstOrFail();

                if ($variant->is_sold_out || $variant->stock_qty < $quantity) {
                    return $this->record($admin, $order, OrderStatus::PaymentReview, 'Insufficient stock at payment verification.');
                }

                $variants->put($variantId, $variant);
            }

            foreach ($quantities as $variantId => $quantity) {
                $variants[$variantId]->decrement('stock_qty', $quantity);
            }

            return $this->record($admin, $order, OrderStatus::Queued);
        }, attempts: 3);
    }

    private function record(User $admin, Order $order, OrderStatus $status, ?string $reason = null): Order
    {
        $now = now();
        $from = $order->order_status;

        $order->update([
            'paid_at' => $now,
            'payment_verified_by_user_id' => $admin->id,
            'order_status' => $status,
        ]);

        $order->statusHistory()->create([
            'from_status' => $from,
            'to_status' => $status,
            'changed_by_user_id' => $admin->id,
            'changed_at' => $now,
            'reason' => $reason,
        ]);

        return $order;
    }
}
