<?php

namespace Tests\Feature;

use App\Actions\Otoms\CheckoutCart;
use App\Actions\Otoms\ConfirmQrisPayment;
use App\Actions\Otoms\CreateOnSiteOrder;
use App\Actions\Otoms\ManageCart;
use App\Models\CustomerNotification;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\User;
use Database\Seeders\OtomsDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CustomerNotificationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_customers_can_filter_live_notifications_and_mark_them_read(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $customer = User::query()->where('role', 'customer')->sole();
        $cashier = User::query()->where('role', 'admin')->sole();
        $order = $this->placeOrder($customer);
        app(ConfirmQrisPayment::class)->handle($cashier, $order, $order->total_price);

        $this->actingAs($customer)->patch(route('profile.update'), [
            'name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+62 812-3456-7890',
        ])->assertRedirect(route('profile.edit'));

        $this->get(route('otoms.notifications.index', ['category' => 'order']))->assertInertia(fn (Assert $page) => $page
            ->component('storefront/notifications')
            ->where('unread', 3)
            ->where('category', 'order')
            ->has('notifications.data', 2)
            ->where('notifications.data.0.title', 'Pesananmu sudah masuk dapur'));

        $account = CustomerNotification::query()->where('category', 'account')->sole();
        $this->post(route('otoms.notifications.read', ['notification' => $account, 'category' => 'account']))
            ->assertRedirect(route('otoms.notifications.index', ['category' => 'account']));
        $this->get(route('otoms.notifications.index', ['category' => 'account']))->assertInertia(fn (Assert $page) => $page
            ->where('unread', 2)
            ->where('notifications.data.0.unread', false)
            ->where('notifications.data.0.title', 'Profilmu berhasil diperbarui'));

        $firstOrderUpdate = CustomerNotification::query()->where('order_status_history_id', $order->statusHistory()->first()->id)->sole();
        $this->post(route('otoms.notifications.read', $firstOrderUpdate), ['open' => true], ['X-Inertia' => 'true'])
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', route('otoms.orders.show', $order->order_number));

        $this->post(route('otoms.notifications.read-all'))->assertRedirect(route('otoms.notifications.index'));
        $this->get(route('otoms.notifications.index', ['category' => 'promo']))->assertInertia(fn (Assert $page) => $page
            ->where('unread', 0)
            ->has('notifications.data', 0));
    }

    public function test_notifications_and_read_actions_are_private_to_the_customer(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $owner = User::query()->where('role', 'customer')->sole();
        $other = User::factory()->create();
        $this->placeOrder($owner);
        $notification = CustomerNotification::query()->sole();

        $this->get(route('otoms.notifications.index'))->assertRedirect(route('login'));
        $this->actingAs($other)->get(route('otoms.notifications.index'))->assertInertia(fn (Assert $page) => $page
            ->has('notifications.data', 0)
            ->where('unread', 0));
        $this->post(route('otoms.notifications.read', $notification), ['open' => true])->assertNotFound();
        $this->post(route('otoms.notifications.read-all'))->assertRedirect();
        $this->assertNull($notification->refresh()->read_at);
    }

    public function test_on_site_orders_do_not_create_customer_notifications_and_walk_in_account_is_inactive(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $admin = User::query()->where('role', 'admin')->sole();
        $variant = MenuVariant::query()->firstOrFail();

        app(CreateOnSiteOrder::class)->handle($admin, [
            'idempotency_key' => (string) Str::uuid(),
            'fulfillment_type' => 'dine_in',
            'payment_method' => 'cash',
            'mark_as_paid' => true,
            'customer_name' => 'Walk-in Test',
            'items' => [
                ['variant_id' => $variant->id, 'quantity' => 1],
            ],
        ]);

        $walkIn = User::query()->where('username', 'walk-in-customer')->sole();
        $this->assertSame('customer', $walkIn->role);
        $this->assertFalse($walkIn->is_active);
        $this->assertDatabaseCount('customer_notifications', 0);
    }

    private function placeOrder(User $customer): Order
    {
        $variant = MenuVariant::query()->firstOrFail();
        $line = app(ManageCart::class)->add($customer, $variant->id, 1, []);

        return app(CheckoutCart::class)->handle($customer, [
            'request_id' => (string) Str::uuid(),
            'line_ids' => [$line->id],
            'fulfillment_type' => 'pickup',
        ]);
    }
}
