<?php

use App\Enums\OrderStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('carts', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_user_id')->unique()->constrained('users')->cascadeOnDelete();
        });

        Schema::create('cart_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('cart_id')->constrained()->cascadeOnDelete();
            $table->foreignId('variant_id')->constrained('menu_variants')->restrictOnDelete();
            $table->unsignedInteger('quantity');
            $table->boolean('is_selected')->default(true);
            $table->binary('configuration_key', length: 32, fixed: true);
            $table->unique(['cart_id', 'variant_id', 'configuration_key'], 'cart_items_configuration_unique');
        });

        Schema::create('cart_item_toppings', function (Blueprint $table): void {
            $table->foreignId('cart_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('topping_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity_per_portion')->default(1);
            $table->primary(['cart_item_id', 'topping_id']);
        });

        $statuses = ['awaiting_payment', 'payment_review', 'queued', 'preparing', 'ready',
            'out_for_delivery', 'completed', 'cancelled'];

        Schema::create('orders', function (Blueprint $table) use ($statuses): void {
            $table->id();
            $table->string('order_number', 32)->unique();
            $table->uuid('checkout_request_id');
            $table->foreignId('customer_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('created_by_admin_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->enum('sales_channel', ['online', 'on_site']);
            $table->enum('fulfillment_type', ['pickup', 'delivery', 'dine_in']);
            $table->text('delivery_address')->nullable();
            $table->string('delivery_phone', 32)->nullable();
            $table->text('custom_note')->nullable();
            $table->unsignedBigInteger('delivery_fee')->default(0);
            $table->unsignedBigInteger('total_price');
            $table->enum('order_status', $statuses)->default(OrderStatus::AwaitingPayment->value);
            $table->dateTime('paid_at', 6)->nullable()->index();
            $table->foreignId('payment_verified_by_user_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('refunded_at', 6)->nullable();
            $table->dateTime('created_at', 6);
            $table->dateTime('updated_at', 6);

            $table->unique(['customer_user_id', 'checkout_request_id'], 'orders_checkout_request_unique');
            $table->index(['order_status', 'updated_at', 'id'], 'orders_queue_index');
            $table->index(['customer_user_id', 'created_at', 'id'], 'orders_customer_history_index');
        });

        Schema::create('order_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->restrictOnDelete();
            $table->foreignId('variant_id')->constrained('menu_variants')->restrictOnDelete();
            $table->string('menu_name_at_order', 120);
            $table->string('size_at_order', 50);
            $table->unsignedInteger('quantity');
            $table->unsignedBigInteger('unit_price');
            $table->unsignedBigInteger('subtotal_price');
        });

        Schema::create('order_item_toppings', function (Blueprint $table): void {
            $table->foreignId('order_item_id')->constrained()->restrictOnDelete();
            $table->foreignId('topping_id')->constrained()->restrictOnDelete();
            $table->string('topping_name_at_order', 100);
            $table->unsignedInteger('quantity_per_portion');
            $table->unsignedBigInteger('unit_price_at_order');
            $table->primary(['order_item_id', 'topping_id']);
        });

        Schema::create('order_status_history', function (Blueprint $table) use ($statuses): void {
            $table->id();
            $table->foreignId('order_id')->constrained()->restrictOnDelete();
            $table->enum('from_status', $statuses)->nullable();
            $table->enum('to_status', $statuses);
            $table->foreignId('changed_by_user_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->dateTime('changed_at', 6);
            $table->string('reason', 255)->nullable();

            $table->index(['order_id', 'changed_at', 'id'], 'order_status_history_timeline_index');
        });

        if (DB::connection()->getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE cart_items ADD CONSTRAINT cart_items_positive_quantity CHECK (quantity > 0)');
            DB::statement('ALTER TABLE order_items ADD CONSTRAINT order_items_positive_quantity CHECK (quantity > 0)');
            DB::statement('ALTER TABLE cart_item_toppings ADD CONSTRAINT cart_item_toppings_positive_quantity CHECK (quantity_per_portion > 0)');
            DB::statement('ALTER TABLE order_item_toppings ADD CONSTRAINT order_item_toppings_positive_quantity CHECK (quantity_per_portion > 0)');
            DB::statement("ALTER TABLE orders ADD CONSTRAINT orders_delivery_contact CHECK (
                fulfillment_type <> 'delivery' OR (
                    delivery_address IS NOT NULL AND CHAR_LENGTH(TRIM(delivery_address)) > 0
                    AND delivery_phone IS NOT NULL AND CHAR_LENGTH(TRIM(delivery_phone)) > 0
                )
            )");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_status_history');
        Schema::dropIfExists('order_item_toppings');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('cart_item_toppings');
        Schema::dropIfExists('cart_items');
        Schema::dropIfExists('carts');
    }
};
