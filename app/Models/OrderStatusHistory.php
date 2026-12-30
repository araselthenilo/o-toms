<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderStatusHistory extends Model
{
    protected $table = 'order_status_history';

    public $timestamps = false;

    protected $fillable = ['from_status', 'to_status', 'changed_by_user_id', 'changed_at', 'reason'];

    protected $dateFormat = 'Y-m-d H:i:s.u';

    protected $casts = [
        'from_status' => OrderStatus::class,
        'to_status' => OrderStatus::class,
        'changed_at' => 'immutable_datetime',
    ];

    protected static function booted(): void
    {
        static::created(function (self $change): void {
            $order = $change->order;

            if (! $order || $order->sales_channel === 'on_site') {
                return;
            }

            CustomerNotification::query()->create([
                'customer_user_id' => $order->customer_user_id,
                'order_status_history_id' => $change->id,
                'category' => 'order',
                'created_at' => $change->changed_at,
            ]);
        });
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_user_id');
    }
}
