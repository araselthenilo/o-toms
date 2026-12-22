<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerNotification extends Model
{
    public $timestamps = false;

    protected $fillable = ['customer_user_id', 'order_status_history_id', 'category', 'created_at'];

    protected $dateFormat = 'Y-m-d H:i:s.u';

    protected $casts = ['created_at' => 'immutable_datetime', 'read_at' => 'immutable_datetime'];

    /** @return BelongsTo<OrderStatusHistory, $this> */
    public function statusChange(): BelongsTo
    {
        return $this->belongsTo(OrderStatusHistory::class, 'order_status_history_id');
    }
}
