<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $fillable = [
        'order_number', 'checkout_request_id', 'customer_user_id', 'created_by_admin_id', 'sales_channel',
        'fulfillment_type', 'payment_method', 'delivery_address', 'delivery_phone', 'custom_note',
        'delivery_fee', 'total_price', 'order_status', 'paid_at', 'payment_verified_by_user_id',
    ];

    protected $dateFormat = 'Y-m-d H:i:s.u';

    protected $casts = [
        'order_status' => OrderStatus::class,
        'paid_at' => 'immutable_datetime',
        'refunded_at' => 'immutable_datetime',
        'delivery_fee' => 'integer',
        'total_price' => 'integer',
    ];

    /** @return BelongsTo<User, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_user_id');
    }

    /** @return BelongsTo<User, $this> */
    public function enteredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_admin_id');
    }

    /** @return BelongsTo<User, $this> */
    public function paymentVerifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'payment_verified_by_user_id');
    }

    /** @return HasMany<OrderItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /** @return HasMany<OrderStatusHistory, $this> */
    public function statusHistory(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('changed_at')->orderBy('id');
    }
}
