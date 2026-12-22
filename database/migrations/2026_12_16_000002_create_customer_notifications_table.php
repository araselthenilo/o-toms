<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_notifications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('order_status_history_id')->nullable()->unique()
                ->constrained('order_status_history')->cascadeOnDelete();
            $table->string('category', 16);
            $table->dateTime('created_at', 6);
            $table->dateTime('read_at', 6)->nullable();
            $table->index(['customer_user_id', 'created_at', 'id'], 'customer_notifications_feed');
            $table->index(['customer_user_id', 'read_at']);
        });

        DB::table('customer_notifications')->insertUsing(
            ['customer_user_id', 'order_status_history_id', 'category', 'created_at'],
            DB::table('order_status_history')
                ->join('orders', 'orders.id', '=', 'order_status_history.order_id')
                ->selectRaw('orders.customer_user_id, order_status_history.id, ?, order_status_history.changed_at', ['order']),
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_notifications');
    }
};
