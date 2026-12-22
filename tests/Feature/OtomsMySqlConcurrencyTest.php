<?php

namespace Tests\Feature;

use App\Actions\Otoms\CheckoutCart;
use App\Actions\Otoms\ManageCart;
use App\Enums\OrderStatus;
use App\Models\CartItem;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\User;
use Database\Seeders\OtomsDemoSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class OtomsMySqlConcurrencyTest extends TestCase
{
    use DatabaseMigrations;

    protected function beforeRefreshingDatabase(): void
    {
        if (DB::connection()->getDriverName() !== 'mysql') {
            $this->markTestSkipped('Stock locking requires MySQL and separate connections.');
        }

        if (DB::connection()->getDatabaseName() !== 'otoms_test') {
            $this->markTestSkipped('Use the dedicated disposable otoms_test database.');
        }
    }

    public function test_parallel_confirmations_do_not_deduct_twice_or_oversell(): void
    {
        $this->seed(OtomsDemoSeeder::class);
        $admin = User::query()->where('role', 'admin')->firstOrFail();
        $buyer = User::query()->where('role', 'customer')->firstOrFail();
        $otherBuyer = User::factory()->create();
        $variant = MenuVariant::query()->where('size', 'Large')->firstOrFail();
        $variant->forceFill(['stock_qty' => 1])->save();

        $first = $this->placeOrder($buyer, $variant);
        $second = $this->placeOrder($otherBuyer, $variant);

        $this->race($admin, $variant, $first, $first);
        $this->assertSame(OrderStatus::Queued, $first->refresh()->order_status);
        $this->assertSame(0, $variant->refresh()->stock_qty);
        $this->assertSame(2, $first->statusHistory()->count());

        // Restock one portion and let two distinct pending orders compete for it.
        $variant->forceFill(['stock_qty' => 1])->save();
        $third = $this->placeOrder($buyer, $variant);
        $this->race($admin, $variant, $second, $third);
        $outcomes = [$second->refresh()->order_status->value, $third->refresh()->order_status->value];
        sort($outcomes);

        $this->assertSame(['payment_review', 'queued'], $outcomes);
        $this->assertSame(0, $variant->refresh()->stock_qty);
        $this->assertSame(2, $second->statusHistory()->count());
        $this->assertSame(2, $third->statusHistory()->count());
    }

    private function placeOrder(User $buyer, MenuVariant $variant): Order
    {
        app(ManageCart::class)->add($buyer, $variant->id, 1, []);
        $cart = app(ManageCart::class)->forCustomer($buyer);

        return app(CheckoutCart::class)->handle($buyer, [
            'request_id' => (string) Str::uuid(),
            'line_ids' => $cart->items()->get()->map(fn (CartItem $item): int => $item->id)->all(),
            'fulfillment_type' => 'pickup',
        ]);
    }

    private function race(User $admin, MenuVariant $variant, Order $first, Order $second): void
    {
        $dbConfig = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing',
            'DB_CONNECTION' => 'mysql',
            'DB_URL' => '',
            'DB_HOST' => $dbConfig['host'],
            'DB_PORT' => (string) $dbConfig['port'],
            'DB_DATABASE' => $dbConfig['database'],
            'DB_USERNAME' => $dbConfig['username'],
            'DB_PASSWORD' => $dbConfig['password'] ?? '',
        ];

        $workers = array_map(fn (Order $order): Process => new Process([
            PHP_BINARY, base_path('tests/Support/confirm-otoms-payment.php'),
            (string) $admin->id, (string) $order->id,
        ], base_path(), $env, timeout: 15), [$first, $second]);

        try {
            DB::beginTransaction();
            MenuVariant::query()->lockForUpdate()->findOrFail($variant->id);

            foreach ($workers as $worker) {
                $worker->start();
            }

            foreach ($workers as $worker) {
                $this->assertTrue($worker->waitUntil(fn (string $type, string $output): bool => str_contains($output, 'ready')));
            }

            DB::commit();

            foreach ($workers as $worker) {
                $worker->wait();
                $this->assertTrue($worker->isSuccessful(), $worker->getErrorOutput());
            }
        } finally {
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            foreach ($workers as $worker) {
                if ($worker->isRunning()) {
                    $worker->stop();
                }
            }
        }
    }
}
