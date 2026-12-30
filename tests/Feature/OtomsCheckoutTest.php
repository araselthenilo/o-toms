<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\CartItem;
use App\Models\Menu;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Topping;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\OtomsDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

class OtomsCheckoutTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_can_browse_the_showcase_catalog(): void
    {
        $this->seed(DatabaseSeeder::class);

        $shop = $this->get(route('otoms.shop'))->assertInertia(fn(Assert $page) => $page
            ->component('storefront/products')
            ->where('canOrder', false)
            ->has('menus', 19)
            ->where('menus.0.name', 'Choco Crunchy Pastry')
            ->where('menus.0.variants.0.price', 23000)
            ->where('menus.5.name', 'Vanila Pastry'));

        $this->get(route('home'))->assertInertia(fn(Assert $page) => $page
            ->component('welcome')
            ->where('menus', $shop->inertiaProps('menus'))
            ->where('toppings', $shop->inertiaProps('toppings')));
    }

    public function test_both_catalogs_include_the_photo_for_older_chocolate_toast_entries(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $reference = asset('ola-toast/choco-crunch-toast.png');

        foreach (['home', 'otoms.shop'] as $page) {
            $this->get(route($page))->assertInertia(fn(Assert $page) => $page
                ->where('menus.0.name', 'Chocolate Toast')
                ->where('menus.0.image', $reference));
        }

        Menu::query()->where('name', 'Chocolate Toast')->update(['image_path' => 'uploads/chocolate.png']);

        $this->get(route('otoms.shop'))->assertInertia(fn(Assert $page) => $page
            ->where('menus.0.image', asset('uploads/chocolate.png'))
            ->where('menus.0.fallbackImage', $reference));
    }

    public function test_buy_now_adds_the_item_and_opens_checkout_on_the_cart_page(): void
    {
        $this->seed(DatabaseSeeder::class);
        $buyer = $this->demoUser('customer');
        $variant = MenuVariant::query()->firstOrFail();

        $response = $this->actingAs($buyer)->post(route('otoms.cart.add'), [
            'variant_id' => $variant->id,
            'quantity' => 1,
            'open_checkout' => true,
        ]);
        $line = CartItem::query()->sole();

        $response->assertRedirect(route('otoms.cart', ['checkout_line' => $line->id]));
        $this->get(route('otoms.cart', ['checkout_line' => $line->id]))->assertInertia(fn(Assert $page) => $page
            ->component('storefront/cart')
            ->where('openCheckoutLine', $line->id));
    }

    public function test_configured_lines_checkout_and_confirmation_are_idempotent(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $buyer = $this->demoUser('customer');
        $admin = $this->demoUser('admin');
        $large = MenuVariant::query()->where('size', 'Large')->firstOrFail();
        $regular = MenuVariant::query()->where('size', 'Regular')->firstOrFail();
        $cheese = Topping::query()->where('name', 'Cheese')->firstOrFail();
        $peanuts = Topping::query()->where('name', 'Peanuts')->firstOrFail();

        $this->actingAs($buyer)->get(route('otoms.shop'))->assertOk()->assertSee('Chocolate Toast');
        $this->addLine($large, [$cheese->id]);
        $this->addLine($large, [$cheese->id]);
        $this->addLine($large, [$peanuts->id, $cheese->id]);
        $this->addLine($regular);
        [$plainCheese, $cheeseAndPeanuts, $unchecked] = CartItem::query()->orderBy('id')->get()->all();

        $this->assertSame(2, $plainCheese->quantity);
        $this->get(route('otoms.cart'))->assertInertia(fn(Assert $page) => $page
            ->component('storefront/cart')
            ->has('lines', 3)
            ->where('lines.0.total', 36000)
            ->where('lines.1.toppings', ['Cheese', 'Peanuts'])
            ->where('lines.1.total', 20000));
        $payload = $this->payload([$plainCheese->id, $cheeseAndPeanuts->id]);
        $this->post(route('otoms.checkout'), $payload)->assertRedirect();
        $order = Order::query()->sole();
        $this->assertSame(56000, $order->total_price);
        $this->assertSame([36000, 20000], $order->items()->orderBy('id')->pluck('subtotal_price')->all());
        $this->assertSame([1, 2], $order->items()->orderBy('id')->withCount('toppings')->get()->pluck('toppings_count')->all());
        $this->assertDatabaseMissing('cart_items', ['id' => $plainCheese->id]);
        $this->assertDatabaseMissing('cart_items', ['id' => $cheeseAndPeanuts->id]);
        $this->assertDatabaseHas('cart_items', ['id' => $unchecked->id]);
        $this->assertSame(5, $large->refresh()->stock_qty);

        $this->get(route('otoms.orders.show', $order->order_number))->assertOk()->assertSee('Rp56.000');
        $this->post(route('otoms.checkout'), $payload)->assertRedirect(route('otoms.orders.show', $order->order_number));
        $this->post(route('otoms.checkout'), $payload, ['X-Inertia' => 'true'])
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', route('otoms.orders.show', $order->order_number));
        $this->assertDatabaseCount('orders', 1);

        $confirm = route('otoms.admin.payments.confirm', $order->order_number);
        $this->post($confirm, ['received_amount' => 56000])->assertForbidden();
        $this->actingAs($admin)->get(route('otoms.admin.payments'))->assertOk()->assertSee($order->order_number);
        $this->post($confirm, ['received_amount' => 55000])->assertSessionHasErrors('payment');
        $this->assertSame(5, $large->refresh()->stock_qty);
        $this->post($confirm, ['received_amount' => 56000])->assertRedirect();
        $this->post($confirm, ['received_amount' => 56000])->assertRedirect();

        $this->assertSame(2, $large->refresh()->stock_qty);
        $this->assertSame(8, $regular->refresh()->stock_qty);
        $this->assertSame(OrderStatus::Queued, $order->refresh()->order_status);
        $this->assertNotNull($order->paid_at);
        $this->assertSame($admin->id, $order->payment_verified_by_user_id);
        $this->assertSame(2, $order->statusHistory()->count());
    }

    public function test_failed_checkout_does_not_leave_partial_order_or_clear_cart(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $this->actingAs($this->demoUser('customer'))->withoutExceptionHandling();
        $variant = MenuVariant::query()->firstOrFail();
        $topping = Topping::query()->firstOrFail();
        $this->addLine($variant, [$topping->id]);
        $line = CartItem::query()->sole();

        Event::listen('eloquent.creating: ' . OrderItem::class, function (): never {
            throw new RuntimeException('Simulated item write failure');
        });

        try {
            $this->post(route('otoms.checkout'), $this->payload([$line->id]));
            $this->fail('Expected the simulated write to fail.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Simulated item write failure', $exception->getMessage());
        }

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_items', 0);
        $this->assertDatabaseCount('order_status_history', 0);
        $this->assertDatabaseHas('cart_items', ['id' => $line->id]);
        $this->assertDatabaseHas('cart_item_toppings', ['cart_item_id' => $line->id, 'topping_id' => $topping->id]);
    }

    public function test_paid_order_with_short_stock_needs_review_without_partial_deduction(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $regular = MenuVariant::query()->where('size', 'Regular')->firstOrFail();
        $large = MenuVariant::query()->where('size', 'Large')->firstOrFail();
        $this->actingAs($this->demoUser('customer'));
        $this->addLine($regular);
        $this->addLine($large);
        $this->post(route('otoms.checkout'), $this->payload(CartItem::query()->pluck('id')->all()))->assertRedirect();
        $order = Order::query()->sole();
        $large->forceFill(['stock_qty' => 0])->save();

        $this->actingAs($this->demoUser('admin'))->post(
            route('otoms.admin.payments.confirm', $order->order_number),
            ['received_amount' => 27000]
        )->assertRedirect();

        $this->assertSame(OrderStatus::PaymentReview, $order->refresh()->order_status);
        $this->assertNotNull($order->paid_at);
        $this->assertSame(8, $regular->refresh()->stock_qty);
        $this->assertSame(0, $large->refresh()->stock_qty);
        $this->assertDatabaseHas('order_status_history', ['order_id' => $order->id, 'to_status' => 'payment_review']);
    }

    public function test_delivery_requires_a_contact_snapshot_and_order_access_is_private(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $buyer = $this->demoUser('customer');
        $this->actingAs($buyer);
        $this->addLine(MenuVariant::query()->firstOrFail());

        $payload = $this->payload([CartItem::query()->sole()->id]);
        $payload['fulfillment_type'] = 'delivery';
        $this->post(route('otoms.checkout'), $payload)->assertSessionHasErrors(['delivery_phone', 'delivery_address']);
        $this->post(route('otoms.checkout'), $payload + [
            'delivery_phone' => '081234567890',
            'delivery_address' => '15 Demo Street',
        ])->assertRedirect();
        $order = Order::query()->sole();
        $this->assertSame('15 Demo Street', $order->delivery_address);
        $this->assertSame('081234567890', $order->delivery_phone);
        $this->delete(route('profile.destroy'), ['password' => 'otoms-demo-password'])
            ->assertSessionHasErrors('account');
        $this->assertAuthenticatedAs($buyer);

        $this->get(route('otoms.orders.index'))
            ->assertInertia(fn(Assert $page) => $page->component('storefront/orders')
                ->has('orders.data', 1)
                ->where('orders.data.0.number', $order->order_number));

        $other = User::factory()->create();
        $this->actingAs($other)->get(route('otoms.orders.index'))
            ->assertInertia(fn(Assert $page) => $page->component('storefront/orders')
                ->has('orders.data', 0));
        $this->actingAs($other)->get(route('otoms.orders.show', $order->order_number))->assertNotFound();
        $buyer->forceFill(['is_active' => false])->save();
        $this->actingAs($buyer)->post(route('otoms.checkout'), $payload)->assertRedirect(route('login'));
        $this->assertGuest();
    }

    private function demoUser(string $role): User
    {
        return User::query()->where('email', $role . '@otoms.test')->firstOrFail();
    }

    /**
     * @param  list<int>  $toppings
     */
    private function addLine(MenuVariant $variant, array $toppings = []): void
    {
        $this->post(route('otoms.cart.add'), [
            'variant_id' => $variant->id,
            'quantity' => 1,
            'topping_ids' => $toppings,
        ])->assertRedirect(route('otoms.cart'));
    }

    /**
     * @param  list<int>  $ids
     * @return array{request_id: string, line_ids: list<int>, fulfillment_type: string}
     */
    private function payload(array $ids): array
    {
        return ['request_id' => (string) Str::uuid(), 'line_ids' => $ids, 'fulfillment_type' => 'pickup'];
    }
}
