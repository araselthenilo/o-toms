<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Topping;
use Carbon\CarbonImmutable;

class BuildAdminDashboard
{
    public const BUSINESS_TZ = 'Asia/Makassar';

    /** @return array<string, mixed> */
    public function handle(): array
    {
        $nowLocal = CarbonImmutable::now(self::BUSINESS_TZ);
        $todayStartUtc = $nowLocal->startOfDay()->utc();
        $todayEndUtc = $nowLocal->endOfDay()->utc();
        $yesterdayStartUtc = $nowLocal->subDay()->startOfDay()->utc();
        $yesterdayEndUtc = $nowLocal->subDay()->endOfDay()->utc();

        $paidTodayRow = Order::query()
            ->whereNotNull('paid_at')
            ->whereNull('refunded_at')
            ->where('order_status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween('paid_at', [$todayStartUtc, $todayEndUtc])
            ->toBase()
            ->selectRaw('COALESCE(SUM(total_price), 0) as revenue, COUNT(*) as orders_count')
            ->first();

        $todayRevenue = (int) ($paidTodayRow->revenue ?? 0);
        $todayPaidOrders = (int) ($paidTodayRow->orders_count ?? 0);

        $yesterdayRevenue = (int) Order::query()
            ->whereNotNull('paid_at')
            ->whereNull('refunded_at')
            ->where('order_status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween('paid_at', [$yesterdayStartUtc, $yesterdayEndUtc])
            ->sum('total_price');

        $deltaPercent = $yesterdayRevenue > 0
            ? (int) round((($todayRevenue - $yesterdayRevenue) / $yesterdayRevenue) * 100)
            : ($todayRevenue > 0 ? 100 : 0);

        // Operational counts
        $awaitingVerification = Order::query()
            ->whereIn('order_status', [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview])
            ->count();

        $kitchenActive = Order::query()
            ->whereIn('order_status', [OrderStatus::Queued, OrderStatus::Preparing, OrderStatus::Ready, OrderStatus::OutForDelivery])
            ->count();

        $deliveryActive = Order::query()
            ->whereIn('order_status', [OrderStatus::Queued, OrderStatus::Preparing, OrderStatus::Ready, OrderStatus::OutForDelivery])
            ->where('fulfillment_type', 'delivery')
            ->count();

        // Low-stock & out-of-stock alerts
        $variants = MenuVariant::query()->with('menu')->get();
        $outOfStockVariants = $variants->filter(fn (MenuVariant $v): bool => $v->is_sold_out || $v->stock_qty === 0);
        $lowStockVariants = $variants->filter(fn (MenuVariant $v): bool => ! $v->is_sold_out && $v->stock_qty > 0 && $v->stock_qty <= 5);
        $inactiveToppingsCount = Topping::query()->where('is_active', false)->count();

        $stockAlerts = $outOfStockVariants->concat($lowStockVariants)->take(5)->map(fn (MenuVariant $v): array => [
            'id' => $v->id,
            'menuName' => $v->menu?->name ?? 'Menu',
            'size' => $v->size,
            'stockQty' => $v->stock_qty,
            'isOut' => $v->is_sold_out || $v->stock_qty === 0,
        ])->values()->all();

        // Top-selling menus (last 30 days, soft-delete safe using order_items snapshots)
        $thirtyDaysStartUtc = $nowLocal->subDays(29)->startOfDay()->utc();
        $topMenus = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereNotNull('orders.paid_at')
            ->whereNull('orders.refunded_at')
            ->where('orders.order_status', '!=', OrderStatus::Cancelled->value)
            ->where('orders.paid_at', '>=', $thirtyDaysStartUtc)
            ->toBase()
            ->selectRaw('order_items.menu_name_at_order as name, SUM(order_items.quantity) as qty_sold, SUM(order_items.subtotal_price) as revenue')
            ->groupBy('order_items.menu_name_at_order')
            ->orderByDesc('qty_sold')
            ->limit(5)
            ->get()
            ->map(fn ($row): array => [
                'name' => (string) $row->name,
                'qtySold' => (int) $row->qty_sold,
                'revenue' => (int) $row->revenue,
            ])
            ->values()
            ->all();

        // 7-day revenue mini-trend
        $sevenDayStartLocal = $nowLocal->subDays(6)->startOfDay();
        $recentPaid = Order::query()
            ->whereNotNull('paid_at')
            ->whereNull('refunded_at')
            ->where('order_status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween('paid_at', [$sevenDayStartLocal->utc(), $todayEndUtc])
            ->get(['paid_at', 'total_price']);

        $trendBuckets = [];
        for ($i = 0; $i < 7; $i++) {
            $day = $sevenDayStartLocal->addDays($i);
            $key = $day->format('Y-m-d');
            $trendBuckets[$key] = [
                'key' => $key,
                'label' => mb_substr($day->locale('id')->translatedFormat('D'), 0, 3),
                'fullLabel' => $day->locale('id')->translatedFormat('d M'),
                'revenue' => 0,
                'count' => 0,
            ];
        }

        foreach ($recentPaid as $order) {
            if (! $order->paid_at) {
                continue;
            }
            $key = $order->paid_at->setTimezone(self::BUSINESS_TZ)->format('Y-m-d');
            if (isset($trendBuckets[$key])) {
                $trendBuckets[$key]['revenue'] += (int) $order->total_price;
                $trendBuckets[$key]['count']++;
            }
        }

        // Recent 6 orders snapshot
        $recentOrders = Order::query()
            ->with(['customer', 'items' => fn ($q) => $q->orderBy('id')])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(function (Order $order): array {
                $first = $order->items->first();

                return [
                    'id' => $order->id,
                    'orderNumber' => $order->order_number,
                    'customerName' => $order->customer?->name ?? 'Pelanggan',
                    'salesChannel' => $order->sales_channel,
                    'paymentMethod' => $order->payment_method ?? 'qris',
                    'orderStatus' => $order->order_status->value,
                    'statusLabel' => $order->order_status->customerLabel(),
                    'totalPrice' => $order->total_price,
                    'itemSummary' => $first
                        ? $first->menu_name_at_order.' ('.$first->size_at_order.')'.($order->items->count() > 1 ? ' +'.($order->items->count() - 1) : '')
                        : 'Pesanan Ola Toast',
                    'createdAt' => $order->created_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        return [
            'kpis' => [
                'todayRevenue' => $todayRevenue,
                'todayPaidOrders' => $todayPaidOrders,
                'yesterdayRevenue' => $yesterdayRevenue,
                'deltaPercent' => $deltaPercent,
                'awaitingVerification' => $awaitingVerification,
                'kitchenActive' => $kitchenActive,
                'deliveryActive' => $deliveryActive,
                'lowStockCount' => $lowStockVariants->count(),
                'outOfStockCount' => $outOfStockVariants->count(),
                'inactiveToppingsCount' => $inactiveToppingsCount,
            ],
            'stockAlerts' => $stockAlerts,
            'topMenus' => $topMenus,
            'trend7Days' => array_values($trendBuckets),
            'recentOrders' => $recentOrders,
        ];
    }
}
