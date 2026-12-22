<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class TransitionOrderStatus
{
    public function handle(
        User $admin,
        Order $order,
        OrderStatus $toStatus,
        ?string $note = null,
    ): Order {
        $reason = trim((string) $note) ?: null;

        return DB::transaction(function () use ($admin, $order, $toStatus, $reason): Order {
            $locked = Order::query()->whereKey($order->getKey())->lockForUpdate()->firstOrFail();
            $from = $locked->order_status;

            if (! $this->isValidTransition($locked, $from, $toStatus)) {
                throw ValidationException::withMessages([
                    'status' => "Transisi status dari '{$from->value}' ke '{$toStatus->value}' tidak valid untuk layanan {$locked->fulfillment_type}.",
                ]);
            }

            if ($toStatus === OrderStatus::Cancelled && $reason === null) {
                throw ValidationException::withMessages([
                    'note' => 'Alasan pembatalan wajib diisi.',
                ]);
            }

            if ($toStatus === OrderStatus::Cancelled && $locked->paid_at !== null) {
                $quantities = $locked->items()
                    ->get(['variant_id', 'quantity'])
                    ->groupBy('variant_id')
                    ->map(fn ($items) => (int) $items->sum('quantity'))
                    ->sortKeys(SORT_NUMERIC);

                foreach ($quantities as $variantId => $qty) {
                    $variant = MenuVariant::withTrashed()->whereKey($variantId)->lockForUpdate()->first();
                    if ($variant) {
                        $variant->increment('stock_qty', $qty);
                        if ($variant->is_sold_out && $variant->fresh()?->stock_qty > 0) {
                            $variant->update(['is_sold_out' => false]);
                        }
                    }
                }
            }

            $now = now();
            $locked->update(['order_status' => $toStatus]);

            // OrderStatusHistory::booted() automatically creates CustomerNotification for the order's customer.
            $locked->statusHistory()->create([
                'from_status' => $from,
                'to_status' => $toStatus,
                'changed_by_user_id' => $admin->id,
                'changed_at' => $now,
                'reason' => $reason,
            ]);

            Log::info('order.status.audit', [
                'actor_id' => $admin->id,
                'actor_name' => $admin->name,
                'order_id' => $locked->id,
                'order_number' => $locked->order_number,
                'sales_channel' => $locked->sales_channel,
                'fulfillment_type' => $locked->fulfillment_type,
                'from_status' => $from->value,
                'to_status' => $toStatus->value,
                'reason' => $reason,
            ]);

            return $locked;
        }, attempts: 3);
    }

    private function isValidTransition(Order $order, OrderStatus $from, OrderStatus $to): bool
    {
        return match ($from) {
            OrderStatus::Queued => in_array($to, [OrderStatus::Preparing, OrderStatus::Cancelled], true),
            OrderStatus::Preparing => $to === OrderStatus::Ready,
            OrderStatus::Ready => $order->fulfillment_type === 'delivery'
                ? $to === OrderStatus::OutForDelivery
                : $to === OrderStatus::Completed,
            OrderStatus::OutForDelivery => $to === OrderStatus::Completed,
            default => false,
        };
    }
}
