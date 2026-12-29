<?php

namespace App\Actions\Otoms;

use App\Enums\OrderStatus;
use App\Models\Order;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class BuildFinanceReport
{
    public const BUSINESS_TZ = 'Asia/Makassar';

    /**
     * @param  array{
     *     period: 'daily'|'monthly'|'custom',
     *     date_from: ?string,
     *     date_to: ?string,
     *     sales_channel: 'all'|'online'|'on_site',
     *     payment_method: 'all'|'cash'|'qris',
     *     order_status: string,
     *     search: string
     * }  $filters
     * @return array<string, mixed>
     */
    public function handle(array $filters): array
    {
        $nowLocal = CarbonImmutable::now(self::BUSINESS_TZ);

        [$startLocal, $endLocal] = $this->resolveRange($filters, $nowLocal);
        $startUtc = $startLocal->utc();
        $endUtc = $endLocal->utc();

        $paidBase = Order::query()
            ->whereNotNull('paid_at')
            ->whereNull('refunded_at')
            ->where('order_status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween('paid_at', [$startUtc, $endUtc]);

        $this->applySharedFilters($paidBase, $filters);

        $totalsRow = (clone $paidBase)->toBase()
            ->selectRaw('COALESCE(SUM(total_price), 0) as total_revenue, COUNT(*) as total_paid_orders')
            ->first();

        $totalRevenue = (int) ($totalsRow->total_revenue ?? 0);
        $totalPaidOrders = (int) ($totalsRow->total_paid_orders ?? 0);
        $averageOrderValue = $totalPaidOrders > 0 ? (int) round($totalRevenue / $totalPaidOrders) : 0;

        $paymentSplit = (clone $paidBase)->toBase()
            ->selectRaw("COALESCE(payment_method, 'qris') as method, COALESCE(SUM(total_price), 0) as revenue, COUNT(*) as count")
            ->groupByRaw("COALESCE(payment_method, 'qris')")
            ->get()
            ->keyBy('method');

        $channelSplit = (clone $paidBase)->toBase()
            ->selectRaw('sales_channel as channel, COALESCE(SUM(total_price), 0) as revenue, COUNT(*) as count')
            ->groupBy('sales_channel')
            ->get()
            ->keyBy('channel');

        $paidRows = (clone $paidBase)->get(['paid_at', 'total_price']);
        $trend = $this->buildTrendSeries($paidRows, $filters['period'], $startLocal, $endLocal);

        // Previous equivalent period delta (for hero badge)
        $spanSeconds = max(86400, (int) $startLocal->diffInSeconds($endLocal) + 1);
        $prevStartUtc = $startLocal->subSeconds($spanSeconds)->utc();
        $prevEndUtc = $startLocal->subSecond()->utc();

        $prevQuery = Order::query()
            ->whereNotNull('paid_at')
            ->whereNull('refunded_at')
            ->where('order_status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween('paid_at', [$prevStartUtc, $prevEndUtc]);
        $this->applySharedFilters($prevQuery, $filters);
        $prevRevenue = (int) $prevQuery->sum('total_price');
        $deltaPercent = $prevRevenue > 0
            ? (int) round((($totalRevenue - $prevRevenue) / $prevRevenue) * 100)
            : ($totalRevenue > 0 ? 100 : 0);

        // Paginated Order History (includes all statuses matching filter, soft-delete safe)
        $historyQuery = Order::query()
            ->whereBetween('created_at', [$startUtc, $endUtc])
            ->with([
                'customer',
                'enteredBy',
                'paymentVerifier',
                'items' => fn ($q) => $q->orderBy('id'),
                'items.variant' => fn ($q) => $q->withTrashed()->with(['menu' => fn ($m) => $m->withTrashed()]),
                'items.toppings',
                'statusHistory.actor',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $this->applySharedFilters($historyQuery, $filters);
        if ($filters['order_status'] !== 'all') {
            $historyQuery->where('order_status', $filters['order_status']);
        }

        $appendParams = array_filter([
            'period' => $filters['period'],
            'date_from' => $startLocal->toDateString(),
            'date_to' => $endLocal->toDateString(),
            'sales_channel' => $filters['sales_channel'] !== 'all' ? $filters['sales_channel'] : null,
            'payment_method' => $filters['payment_method'] !== 'all' ? $filters['payment_method'] : null,
            'order_status' => $filters['order_status'] !== 'all' ? $filters['order_status'] : null,
            'search' => $filters['search'] !== '' ? $filters['search'] : null,
        ], fn ($v) => $v !== null);

        $orders = $historyQuery->paginate(15)->appends($appendParams)->through(function (Order $order): array {
            return [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'salesChannel' => $order->sales_channel,
                'fulfillmentType' => $order->fulfillment_type,
                'paymentMethod' => $order->payment_method ?? 'qris',
                'orderStatus' => $order->order_status->value,
                'statusLabel' => $order->order_status->customerLabel(),
                'customerName' => $order->customer?->name ?? 'Pelanggan',
                'deliveryPhone' => $order->delivery_phone,
                'deliveryAddress' => $order->delivery_address,
                'customNote' => $order->custom_note,
                'totalPrice' => $order->total_price,
                'paidAt' => $order->paid_at?->toIso8601String(),
                'refundedAt' => $order->refunded_at?->toIso8601String(),
                'createdAt' => $order->created_at?->toIso8601String(),
                'itemCount' => (int) $order->items->sum('quantity'),
                'items' => $order->items->map(fn ($item): array => [
                    'id' => $item->id,
                    'menuName' => $item->menu_name_at_order,
                    'size' => $item->size_at_order,
                    'quantity' => $item->quantity,
                    'unitPrice' => $item->unit_price,
                    'subtotalPrice' => $item->subtotal_price,
                    'toppings' => $item->toppings->map(fn ($t): array => [
                        'name' => (string) $t->pivot->getAttribute('topping_name_at_order'),
                        'qty' => (int) $t->pivot->getAttribute('quantity_per_portion'),
                        'unitPrice' => (int) $t->pivot->getAttribute('unit_price_at_order'),
                    ])->values()->all(),
                ])->values()->all(),
                'timeline' => $order->statusHistory->map(fn ($h): array => [
                    'id' => $h->id,
                    'fromStatus' => $h->from_status?->customerLabel(),
                    'toStatus' => $h->to_status->customerLabel(),
                    'actorName' => $h->actor?->name ?? 'Sistem',
                    'changedAt' => $h->changed_at?->toIso8601String(),
                    'reason' => $h->reason,
                ])->values()->all(),
            ];
        });

        return [
            'filters' => [
                ...$filters,
                'date_from' => $startLocal->toDateString(),
                'date_to' => $endLocal->toDateString(),
            ],
            'rangeLabel' => $this->formatRangeLabel($filters['period'], $startLocal, $endLocal),
            'kpis' => [
                'totalRevenue' => $totalRevenue,
                'totalPaidOrders' => $totalPaidOrders,
                'averageOrderValue' => $averageOrderValue,
                'prevRevenue' => $prevRevenue,
                'deltaPercent' => $deltaPercent,
                'cashRevenue' => (int) ($paymentSplit->get('cash')->revenue ?? 0),
                'cashCount' => (int) ($paymentSplit->get('cash')->count ?? 0),
                'qrisRevenue' => (int) ($paymentSplit->get('qris')->revenue ?? 0),
                'qrisCount' => (int) ($paymentSplit->get('qris')->count ?? 0),
                'onlineRevenue' => (int) ($channelSplit->get('online')->revenue ?? 0),
                'onlineCount' => (int) ($channelSplit->get('online')->count ?? 0),
                'onSiteRevenue' => (int) ($channelSplit->get('on_site')->revenue ?? 0),
                'onSiteCount' => (int) ($channelSplit->get('on_site')->count ?? 0),
            ],
            'trend' => $trend,
            'orders' => $orders,
        ];
    }

    /**
     * @param  array{period: string, date_from: ?string, date_to: ?string}  $filters
     * @return array{CarbonImmutable, CarbonImmutable}
     */
    private function resolveRange(array $filters, CarbonImmutable $nowLocal): array
    {
        if ($filters['period'] === 'monthly') {
            $start = $filters['date_from']
                ? CarbonImmutable::createFromFormat('Y-m-d', $filters['date_from'], self::BUSINESS_TZ)->startOfMonth()
                : $nowLocal->startOfYear();
            $end = $filters['date_to']
                ? CarbonImmutable::createFromFormat('Y-m-d', $filters['date_to'], self::BUSINESS_TZ)->endOfMonth()
                : $nowLocal->endOfYear();

            return $start->lte($end) ? [$start, $end] : [$end->startOfMonth(), $start->endOfMonth()];
        }

        if ($filters['period'] === 'custom' && $filters['date_from'] && $filters['date_to']) {
            $start = CarbonImmutable::createFromFormat('Y-m-d', $filters['date_from'], self::BUSINESS_TZ)->startOfDay();
            $end = CarbonImmutable::createFromFormat('Y-m-d', $filters['date_to'], self::BUSINESS_TZ)->endOfDay();

            return $start->lte($end) ? [$start, $end] : [$end->startOfDay(), $start->endOfDay()];
        }

        // Default 'daily': last 7 days ending today (matches Figma 7-bar weekly visual) or custom month if provided.
        $end = $filters['date_to']
            ? CarbonImmutable::createFromFormat('Y-m-d', $filters['date_to'], self::BUSINESS_TZ)->endOfDay()
            : $nowLocal->endOfDay();
        $start = $filters['date_from']
            ? CarbonImmutable::createFromFormat('Y-m-d', $filters['date_from'], self::BUSINESS_TZ)->startOfDay()
            : $end->subDays(6)->startOfDay();

        return $start->lte($end) ? [$start, $end] : [$end->startOfDay(), $start->endOfDay()];
    }

    /**
     * @param  Builder<Order>  $query
     * @param  array{sales_channel: string, payment_method: string, search: string}  $filters
     */
    private function applySharedFilters(Builder $query, array $filters): void
    {
        if ($filters['sales_channel'] !== 'all') {
            $query->where('sales_channel', $filters['sales_channel']);
        }

        if ($filters['payment_method'] !== 'all') {
            $query->where('payment_method', $filters['payment_method']);
        }

        if ($filters['search'] !== '') {
            $needle = '%'.$filters['search'].'%';
            $query->where(function (Builder $q) use ($needle): void {
                $q->where('order_number', 'like', $needle)
                    ->orWhere('custom_note', 'like', $needle)
                    ->orWhereHas('customer', fn (Builder $c) => $c->where('name', 'like', $needle));
            });
        }
    }

    /**
     * @param  Collection<int, Order>  $paidRows
     * @return list<array{key: string, label: string, fullLabel: string, revenue: int, count: int}>
     */
    private function buildTrendSeries(
        Collection $paidRows,
        string $period,
        CarbonImmutable $startLocal,
        CarbonImmutable $endLocal,
    ): array {
        $isMonthly = $period === 'monthly' || $startLocal->diffInDays($endLocal) > 45;
        $buckets = [];

        if ($isMonthly) {
            $cursor = $startLocal->startOfMonth();
            $limit = $endLocal->endOfMonth();
            while ($cursor->lte($limit) && count($buckets) < 24) {
                $key = $cursor->format('Y-m');
                $buckets[$key] = [
                    'key' => $key,
                    'label' => $cursor->locale('id')->translatedFormat('M'),
                    'fullLabel' => $cursor->locale('id')->translatedFormat('F Y'),
                    'revenue' => 0,
                    'count' => 0,
                ];
                $cursor = $cursor->addMonth();
            }
        } else {
            $cursor = $startLocal->startOfDay();
            $limit = $endLocal->endOfDay();
            while ($cursor->lte($limit) && count($buckets) < 46) {
                $key = $cursor->format('Y-m-d');
                $buckets[$key] = [
                    'key' => $key,
                    'label' => $startLocal->diffInDays($endLocal) <= 7
                        ? mb_substr($cursor->locale('id')->translatedFormat('D'), 0, 3)
                        : $cursor->format('d'),
                    'fullLabel' => $cursor->locale('id')->translatedFormat('d M Y'),
                    'revenue' => 0,
                    'count' => 0,
                ];
                $cursor = $cursor->addDay();
            }
        }

        foreach ($paidRows as $row) {
            if (! $row->paid_at) {
                continue;
            }
            $local = $row->paid_at->setTimezone(self::BUSINESS_TZ);
            $key = $isMonthly ? $local->format('Y-m') : $local->format('Y-m-d');
            if (isset($buckets[$key])) {
                $buckets[$key]['revenue'] += (int) $row->total_price;
                $buckets[$key]['count']++;
            }
        }

        return array_values($buckets);
    }

    private function formatRangeLabel(string $period, CarbonImmutable $start, CarbonImmutable $end): string
    {
        if ($period === 'monthly') {
            return $start->locale('id')->translatedFormat('M Y').' – '.$end->locale('id')->translatedFormat('M Y');
        }

        return $start->locale('id')->translatedFormat('d M Y').' – '.$end->locale('id')->translatedFormat('d M Y');
    }
}
