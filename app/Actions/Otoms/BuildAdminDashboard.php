<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\Menu;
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
        $topMenuRows = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereNotNull('orders.paid_at')
            ->whereNull('orders.refunded_at')
            ->where('orders.order_status', '!=', OrderStatus::Cancelled->value)
            ->where('orders.paid_at', '>=', $thirtyDaysStartUtc)
            ->toBase()
            ->selectRaw('order_items.menu_name_at_order as name, order_items.size_at_order as size, MAX(order_items.variant_id) as sample_variant_id, SUM(order_items.quantity) as qty_sold, SUM(order_items.subtotal_price) as revenue')
            ->groupBy('order_items.menu_name_at_order', 'order_items.size_at_order')
            ->get();

        $totalPortions = 0;
        $totalMenuRevenue = 0;
        $sizeCounts = [];
        $groupedMenus = [];

        foreach ($topMenuRows as $row) {
            $name = (string) $row->name;
            $size = trim((string) ($row->size ?? ''));
            $sizeKey = $size !== '' ? $size : 'Lainnya';
            $qty = (int) $row->qty_sold;
            $rev = (int) $row->revenue;
            $variantId = $row->sample_variant_id !== null ? (int) $row->sample_variant_id : null;

            $totalPortions += $qty;
            $totalMenuRevenue += $rev;
            $sizeCounts[$sizeKey] = ($sizeCounts[$sizeKey] ?? 0) + $qty;

            if (! isset($groupedMenus[$name])) {
                $groupedMenus[$name] = [
                    'name' => $name,
                    'qtySold' => 0,
                    'revenue' => 0,
                    'sampleVariantId' => $variantId,
                    'sizes' => [],
                ];
            } elseif ($groupedMenus[$name]['sampleVariantId'] === null && $variantId !== null) {
                $groupedMenus[$name]['sampleVariantId'] = $variantId;
            }

            $groupedMenus[$name]['qtySold'] += $qty;
            $groupedMenus[$name]['revenue'] += $rev;

            if (! isset($groupedMenus[$name]['sizes'][$sizeKey])) {
                $groupedMenus[$name]['sizes'][$sizeKey] = ['size' => $sizeKey, 'qty' => 0, 'revenue' => 0];
            }
            $groupedMenus[$name]['sizes'][$sizeKey]['qty'] += $qty;
            $groupedMenus[$name]['sizes'][$sizeKey]['revenue'] += $rev;
        }

        $uniqueMenusSold = count($groupedMenus);

        $sortedGroupedMenus = array_values($groupedMenus);
        usort($sortedGroupedMenus, function (array $a, array $b): int {
            return ($b['qtySold'] <=> $a['qtySold'])
                ?: ($b['revenue'] <=> $a['revenue'])
                ?: strcmp($a['name'], $b['name']);
        });

        $topFiveMenus = array_slice($sortedGroupedMenus, 0, 5);

        $sampleVariantIds = array_values(array_filter(array_map(
            fn (array $item): ?int => $item['sampleVariantId'],
            $topFiveMenus
        )));

        $variantsById = $sampleVariantIds !== []
            ? MenuVariant::withTrashed()
                ->with(['menu' => fn ($q) => $q->withTrashed()])
                ->whereIn('id', $sampleVariantIds)
                ->get()
                ->keyBy('id')
            : collect();

        $topNames = array_map(fn (array $item): string => $item['name'], $topFiveMenus);
        $menusByName = $topNames !== []
            ? Menu::withTrashed()
                ->whereIn('name', $topNames)
                ->orderByDesc('id')
                ->get()
                ->unique('name')
                ->keyBy('name')
            : collect();

        $showcase = config('otoms.showcase', []);
        $placeholderImage = '/images/placeholder-toast.svg';

        $topMenus = array_map(function (array $item) use (
            $totalMenuRevenue,
            $variantsById,
            $menusByName,
            $showcase,
            $placeholderImage
        ): array {
            $sizes = array_values($item['sizes']);
            usort($sizes, function (array $a, array $b): int {
                return ($b['qty'] <=> $a['qty'])
                    ?: ($b['revenue'] <=> $a['revenue'])
                    ?: strcmp($a['size'], $b['size']);
            });

            $topSize = $sizes[0]['size'] ?? '-';
            $sizeBreakdown = array_map(
                fn (array $s): array => ['size' => $s['size'], 'qty' => $s['qty']],
                $sizes
            );

            $variant = $item['sampleVariantId'] !== null
                ? $variantsById->get($item['sampleVariantId'])
                : null;
            $menuModel = $variant?->menu ?? $menusByName->get($item['name']);
            $rawImagePath = $menuModel?->image_path ?: ($showcase[$item['name']]['image'] ?? null);

            $imageUrl = $placeholderImage;
            if (is_string($rawImagePath) && $rawImagePath !== '') {
                if (str_starts_with($rawImagePath, 'http://') || str_starts_with($rawImagePath, 'https://')) {
                    $imageUrl = $rawImagePath;
                } else {
                    $normalized = ltrim($rawImagePath, '/');
                    if (file_exists(public_path($normalized))) {
                        $imageUrl = asset($normalized);
                    }
                }
            }

            $sharePercent = $totalMenuRevenue > 0
                ? (int) round(($item['revenue'] / $totalMenuRevenue) * 100)
                : 0;

            return [
                'name' => $item['name'],
                'qtySold' => $item['qtySold'],
                'revenue' => $item['revenue'],
                'image_url' => $imageUrl,
                'share_percent' => $sharePercent,
                'top_size' => $topSize,
                'size_breakdown' => $sizeBreakdown,
            ];
        }, $topFiveMenus);

        $sizeOrder = ['S' => 0, 'M' => 1, 'L' => 2, 'XL' => 3];
        $summarySizes = [];
        foreach ($sizeCounts as $sizeLabel => $qty) {
            $summarySizes[] = ['size' => $sizeLabel, 'qty' => $qty];
        }
        usort($summarySizes, function (array $a, array $b) use ($sizeOrder): int {
            $rankA = $sizeOrder[strtoupper($a['size'])] ?? 99;
            $rankB = $sizeOrder[strtoupper($b['size'])] ?? 99;

            return ($rankA <=> $rankB)
                ?: ($b['qty'] <=> $a['qty'])
                ?: strcmp($a['size'], $b['size']);
        });

        $topMenusSummary = [
            'total_portions' => $totalPortions,
            'unique_menus_sold' => $uniqueMenusSold,
            'total_revenue' => $totalMenuRevenue,
            'size_breakdown' => $summarySizes,
        ];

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
            $fullLabel = $day->locale('id')->translatedFormat('l, j M Y');
            $trendBuckets[$key] = [
                'key' => $key,
                'label' => mb_substr($day->locale('id')->translatedFormat('D'), 0, 3),
                'fullLabel' => mb_strtoupper(mb_substr($fullLabel, 0, 1)).mb_substr($fullLabel, 1),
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
            'topMenusSummary' => $topMenusSummary,
            'trend7Days' => array_values($trendBuckets),
            'recentOrders' => $recentOrders,
        ];
    }
}
