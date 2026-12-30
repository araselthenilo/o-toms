<?php

namespace Tests\Feature;

use App\Actions\Otoms\BuildFinanceReport;
use App\Enums\OrderStatus;
use App\Models\Menu;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\Topping;
use App\Models\User;
use Database\Seeders\OtomsDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminFinanceExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_customers_receive_403_for_export_print_and_receipt_endpoints(): void
    {
        [$admin, $customer, $order] = $this->seedOrderFixture();

        $this->actingAs($customer)
            ->get(route('otoms.admin.finance.export'))
            ->assertForbidden();

        $this->actingAs($customer)
            ->get(route('otoms.admin.finance.print'))
            ->assertForbidden();

        $this->actingAs($customer)
            ->get(route('otoms.admin.orders.receipt', $order->order_number))
            ->assertForbidden();

        // Sanity check unused variable
        $this->assertSame('admin', $admin->role);
    }

    public function test_guests_are_redirected_to_login_for_export_print_and_receipt_endpoints(): void
    {
        [, , $order] = $this->seedOrderFixture();

        $this->get(route('otoms.admin.finance.export'))->assertRedirect(route('login'));
        $this->get(route('otoms.admin.finance.print'))->assertRedirect(route('login'));
        $this->get(route('otoms.admin.orders.receipt', $order->order_number))->assertRedirect(route('login'));
    }

    public function test_admin_can_export_csv_with_utf8_bom_formula_protection_and_soft_deleted_catalog(): void
    {
        Log::spy();

        [$admin, $customer, $paidOrder, $cancelledOrder, $refundedOrder] = $this->seedOrderFixture(withExtraOrders: true);

        // Soft-delete menu, variant, and topping to verify snapshot resilience.
        $variant = MenuVariant::query()->firstOrFail();
        $menu = Menu::query()->findOrFail($variant->menu_id);
        $topping = Topping::query()->where('name', 'Cheese')->firstOrFail();
        $variant->delete();
        $menu->delete();
        $topping->delete();

        $filters = [
            'period' => 'daily',
            'date_from' => now(BuildFinanceReport::BUSINESS_TZ)->subDays(2)->toDateString(),
            'date_to' => now(BuildFinanceReport::BUSINESS_TZ)->toDateString(),
        ];

        $response = $this->actingAs($admin)->get(route('otoms.admin.finance.export', $filters));

        $response->assertOk();
        $contentType = (string) $response->headers->get('Content-Type');
        $this->assertStringContainsString('text/csv', $contentType);
        $this->assertStringContainsString('charset=UTF-8', $contentType);
        $this->assertStringContainsString(
            'laporan-keuangan-ola-toast-',
            (string) $response->headers->get('Content-Disposition'),
        );

        $csv = $response->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        // Formula injection payload in custom_note must be prefixed with apostrophe
        $this->assertStringContainsString("'=SUM(A1:A2)", $csv);
        // Snapshot menu, size, and topping remain intact after soft deletes
        $this->assertStringContainsString('Chocolate Toast', $csv);
        $this->assertStringContainsString('Large', $csv);
        $this->assertStringContainsString('Cheese', $csv);
        // Recognized paid order vs non-recognized cancelled/refunded orders
        $this->assertStringContainsString($paidOrder->order_number, $csv);
        $this->assertStringContainsString($cancelledOrder->order_number, $csv);
        $this->assertStringContainsString($refundedOrder->order_number, $csv);
        $this->assertStringContainsString('Rp41.000', $csv);
        $this->assertStringContainsString(',Ya', $csv);
        $this->assertStringContainsString(',Tidak', $csv);

        Log::shouldHaveReceived('info')->withArgs(function (string $message, array $context) use ($admin): bool {
            return $message === 'finance.audit'
                && ($context['action'] ?? null) === 'export_csv'
                && ($context['user_id'] ?? null) === $admin->id;
        })->once();

        $this->assertSame('customer', $customer->role);
    }

    public function test_admin_can_view_print_report_and_totals_match_build_finance_report(): void
    {
        Log::spy();

        [$admin, , $paidOrder, $cancelledOrder, $refundedOrder] = $this->seedOrderFixture(withExtraOrders: true);

        // Soft-delete referenced catalog items
        MenuVariant::query()->delete();
        Menu::query()->delete();
        Topping::query()->delete();

        $dateFrom = now(BuildFinanceReport::BUSINESS_TZ)->subDays(2)->toDateString();
        $dateTo = now(BuildFinanceReport::BUSINESS_TZ)->toDateString();

        $reportData = app(BuildFinanceReport::class)->handle([
            'period' => 'daily',
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'sales_channel' => 'all',
            'payment_method' => 'all',
            'order_status' => 'all',
            'search' => '',
        ]);

        $response = $this->actingAs($admin)->get(route('otoms.admin.finance.print', [
            'period' => 'daily',
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
        ]));

        $expectedFormattedTotal = 'Rp'.number_format($reportData['kpis']['totalRevenue'], 0, ',', '.');

        $response->assertOk()
            ->assertSee('Ola Toast — Transkrip Laporan Keuangan')
            ->assertSee('Cetak / Simpan PDF')
            ->assertSee('WITA')
            ->assertSee($admin->name)
            ->assertSee($expectedFormattedTotal)
            ->assertSee($paidOrder->order_number)
            ->assertSee($cancelledOrder->order_number)
            ->assertSee($refundedOrder->order_number)
            ->assertSee('Chocolate Toast')
            ->assertSee('Cheese')
            ->assertSee('Rp5.000');

        Log::shouldHaveReceived('info')->withArgs(function (string $message, array $context) use ($admin): bool {
            return $message === 'finance.audit'
                && ($context['action'] ?? null) === 'print_report'
                && ($context['user_id'] ?? null) === $admin->id;
        })->once();
    }

    public function test_admin_can_view_order_receipt_with_soft_deleted_catalog_and_delivery_details(): void
    {
        Log::spy();

        [$admin, $customer, $order] = $this->seedOrderFixture();

        // Soft-delete referenced catalog items
        MenuVariant::query()->delete();
        Menu::query()->delete();
        Topping::query()->delete();

        $response = $this->actingAs($admin)->get(route('otoms.admin.orders.receipt', $order->order_number));

        $response->assertOk()
            ->assertSee('OLA TOAST')
            ->assertSee($order->order_number)
            ->assertSee($customer->name)
            ->assertSee('DELIVERY')
            ->assertSee('Jl. Sultan Alauddin No. 10')
            ->assertSee('081234567890')
            ->assertSee('Chocolate Toast')
            ->assertSee('Large')
            ->assertSee('Cheese')
            ->assertSee('Rp5.000')
            ->assertSee('Rp41.000')
            ->assertSee('LUNAS')
            ->assertSee('WITA')
            ->assertSee('Cetak / Simpan Struk');

        Log::shouldHaveReceived('info')->withArgs(function (string $message, array $context) use ($admin, $order): bool {
            return $message === 'order.audit'
                && ($context['action'] ?? null) === 'view_receipt'
                && ($context['order_number'] ?? null) === $order->order_number
                && ($context['user_id'] ?? null) === $admin->id;
        })->once();
    }

    public function test_single_month_monthly_filter_returns_all_daily_trend_slots_with_zero_filled_days(): void
    {
        $report = app(BuildFinanceReport::class)->handle([
            'period' => 'monthly',
            'date_from' => '2026-12-01',
            'date_to' => '2026-12-31',
            'sales_channel' => 'all',
            'payment_method' => 'all',
            'order_status' => 'all',
            'search' => '',
        ]);

        $this->assertCount(31, $report['trend']);
        $this->assertSame('1', $report['trend'][0]['label']);
        $this->assertSame('31', $report['trend'][30]['label']);
        $this->assertSame(0, $report['trend'][0]['revenue']);
        $this->assertSame(0, $report['trend'][0]['count']);
        $this->assertStringContainsString('Des 2026', $report['trend'][0]['fullLabel']);

        $yearlyReport = app(BuildFinanceReport::class)->handle([
            'period' => 'monthly',
            'date_from' => null,
            'date_to' => null,
            'sales_channel' => 'all',
            'payment_method' => 'all',
            'order_status' => 'all',
            'search' => '',
        ]);

        $this->assertCount(12, $yearlyReport['trend']);
    }

    /**
     * @return array{0: User, 1: User, 2: Order, 3?: Order, 4?: Order}
     */
    private function seedOrderFixture(bool $withExtraOrders = false): array
    {
        $this->seed(OtomsDemoSeeder::class);

        $admin = User::query()->where('email', 'admin@otoms.test')->firstOrFail();
        $customer = User::query()->where('email', 'customer@otoms.test')->firstOrFail();
        $variant = MenuVariant::query()->where('size', 'Large')->firstOrFail();
        $cheese = Topping::query()->where('name', 'Cheese')->firstOrFail();

        $now = now(BuildFinanceReport::BUSINESS_TZ)->utc();

        $paidOrder = Order::query()->create([
            'order_number' => 'OT-EXP-001',
            'checkout_request_id' => (string) Str::uuid(),
            'customer_user_id' => $customer->id,
            'sales_channel' => 'online',
            'fulfillment_type' => 'delivery',
            'payment_method' => 'qris',
            'delivery_address' => 'Jl. Sultan Alauddin No. 10',
            'delivery_phone' => '081234567890',
            'custom_note' => '=SUM(A1:A2)',
            'delivery_fee' => 5000,
            'total_price' => 41000,
            'order_status' => OrderStatus::Completed,
            'paid_at' => $now,
        ]);

        $item = $paidOrder->items()->create([
            'variant_id' => $variant->id,
            'menu_name_at_order' => 'Chocolate Toast',
            'size_at_order' => 'Large',
            'quantity' => 2,
            'unit_price' => 15000,
            'subtotal_price' => 36000,
        ]);

        $item->toppings()->attach($cheese->id, [
            'topping_name_at_order' => 'Cheese',
            'quantity_per_portion' => 1,
            'unit_price_at_order' => 3000,
        ]);

        if (! $withExtraOrders) {
            return [$admin, $customer, $paidOrder];
        }

        $cancelledOrder = Order::query()->create([
            'order_number' => 'OT-EXP-CANC',
            'checkout_request_id' => (string) Str::uuid(),
            'customer_user_id' => $customer->id,
            'sales_channel' => 'on_site',
            'fulfillment_type' => 'dine_in',
            'payment_method' => 'cash',
            'custom_note' => 'Dibatalkan',
            'delivery_fee' => 0,
            'total_price' => 15000,
            'order_status' => OrderStatus::Cancelled,
            'paid_at' => $now,
        ]);

        $refundedOrder = Order::query()->create([
            'order_number' => 'OT-EXP-REF',
            'checkout_request_id' => (string) Str::uuid(),
            'customer_user_id' => $customer->id,
            'sales_channel' => 'online',
            'fulfillment_type' => 'pickup',
            'payment_method' => 'qris',
            'delivery_fee' => 0,
            'total_price' => 20000,
            'order_status' => OrderStatus::Completed,
            'paid_at' => $now,
        ]);
        $refundedOrder->forceFill(['refunded_at' => $now])->save();

        return [$admin, $customer, $paidOrder, $cancelledOrder, $refundedOrder];
    }
}
