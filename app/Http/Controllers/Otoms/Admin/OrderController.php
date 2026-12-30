<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Actions\Otoms\BuildFinanceReport;
use App\Actions\Otoms\ConfirmQrisPayment;
use App\Actions\Otoms\CreateOnSiteOrder;
use App\Actions\Otoms\TransitionOrderStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\RejectOrderPaymentRequest;
use App\Http\Requests\Otoms\Admin\StoreOnSiteOrderRequest;
use App\Http\Requests\Otoms\Admin\TransitionOrderStatusRequest;
use App\Http\Requests\Otoms\Admin\VerifyOrderPaymentRequest;
use App\Models\Menu;
use App\Models\MenuVariant;
use App\Models\Order;
use App\Models\Topping;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    public function index(Request $request): Response
    {
        $statusFilter = $request->query('filter', 'all');
        $allowedFilters = ['all', 'unpaid', 'kitchen', 'processing', 'completed'];
        if (! is_string($statusFilter) || ! in_array($statusFilter, $allowedFilters, true)) {
            $statusFilter = 'all';
        }

        $today = now()->startOfDay();

        $query = Order::query()
            ->with([
                'customer',
                'enteredBy',
                'items' => fn ($q) => $q->orderBy('id'),
                'items.toppings',
            ]);

        if ($statusFilter === 'kitchen') {
            // Kitchen Queue is sorted oldest-first (FIFO) so earlier orders are made first.
            $query->whereIn('order_status', [OrderStatus::Queued, OrderStatus::Preparing, OrderStatus::Ready, OrderStatus::OutForDelivery])
                ->orderBy('created_at')
                ->orderBy('id');
        } else {
            $query->orderByDesc('created_at')->orderByDesc('id');
        }

        if ($statusFilter === 'unpaid') {
            $query->whereIn('order_status', [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview]);
        } elseif ($statusFilter === 'processing') {
            $query->whereIn('order_status', [OrderStatus::Queued, OrderStatus::Preparing, OrderStatus::Ready, OrderStatus::OutForDelivery]);
        } elseif ($statusFilter === 'completed') {
            $query->whereIn('order_status', [OrderStatus::Completed, OrderStatus::Cancelled]);
        }

        $orders = $query->paginate(20)->appends($statusFilter === 'all' ? [] : ['filter' => $statusFilter])->through(function (Order $order): array {
            $firstItem = $order->items->first();

            return [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'salesChannel' => $order->sales_channel,
                'fulfillmentType' => $order->fulfillment_type,
                'paymentMethod' => $order->payment_method ?? 'qris',
                'orderStatus' => $order->order_status->value,
                'statusLabel' => $order->order_status->customerLabel(),
                'paidAt' => $order->paid_at?->toIso8601String(),
                'customerName' => $order->customer?->name ?? 'Pelanggan',
                'deliveryPhone' => $order->delivery_phone,
                'customNote' => $order->custom_note,
                'totalPrice' => $order->total_price,
                'itemCount' => $order->items->sum('quantity'),
                'summaryTitle' => $firstItem
                    ? $firstItem->menu_name_at_order.' ('.$firstItem->size_at_order.')'
                    : 'Pesanan Ola Toast',
                'otherItems' => max(0, $order->items->count() - 1),
                'items' => $order->items->map(fn ($item): array => [
                    'id' => $item->id,
                    'menuName' => $item->menu_name_at_order,
                    'size' => $item->size_at_order,
                    'quantity' => $item->quantity,
                    'unitPrice' => $item->unit_price,
                    'subtotalPrice' => $item->subtotal_price,
                    'toppings' => $item->toppings->pluck('pivot.topping_name_at_order')->values()->all(),
                ])->values()->all(),
                'createdAt' => $order->created_at?->toIso8601String(),
                'canVerify' => in_array($order->order_status, [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview], true),
                'canReject' => in_array($order->order_status, [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview], true),
            ];
        });

        $catalogMenus = Menu::query()
            ->where('is_active', true)
            ->whereHas('category')
            ->with(['category', 'variants' => fn ($q) => $q->orderBy('price')->orderBy('id')])
            ->orderBy('name')
            ->get()
            ->map(fn (Menu $menu): array => [
                'id' => $menu->id,
                'name' => $menu->name,
                'categoryName' => $menu->category?->name ?? '',
                'variants' => $menu->variants->map(fn (MenuVariant $v): array => [
                    'id' => $v->id,
                    'size' => $v->size,
                    'price' => $v->price,
                    'stockQty' => $v->stock_qty,
                    'isSoldOut' => $v->is_sold_out || $v->stock_qty === 0,
                ])->values()->all(),
            ])->values();

        $catalogToppings = Topping::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'price'])
            ->values();

        return Inertia::render('admin/orders', [
            'filter' => $statusFilter,
            'orders' => $orders,
            'summary' => [
                'todayTotal' => Order::query()->where('created_at', '>=', $today)->count(),
                'awaitingVerification' => Order::query()->whereIn('order_status', [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview])->count(),
                'processingCount' => Order::query()->whereIn('order_status', [OrderStatus::Queued, OrderStatus::Preparing, OrderStatus::Ready, OrderStatus::OutForDelivery])->count(),
                'completedToday' => Order::query()->where('order_status', OrderStatus::Completed)->where('updated_at', '>=', $today)->count(),
            ],
            'catalogMenus' => $catalogMenus,
            'catalogToppings' => $catalogToppings,
            'initialIdempotencyKey' => (string) Str::uuid(),
            'qrisImageUrl' => (string) config('otoms.qris_image_url'),
            'lastRefreshed' => now()->toIso8601String(),
        ]);
    }

    public function store(StoreOnSiteOrderRequest $request, CreateOnSiteOrder $creator): RedirectResponse
    {
        /** @var array{idempotency_key: string, fulfillment_type: string, payment_method: string, mark_as_paid?: bool, customer_name?: ?string, delivery_phone?: ?string, custom_note?: ?string, items: list<array{variant_id: int, quantity: int, topping_ids?: list<int>}>} $data */
        $data = $request->validated();
        $data['mark_as_paid'] = $request->boolean('mark_as_paid');

        $order = $creator->handle($request->user(), $data);

        return to_route('otoms.admin.orders')->with(
            'status',
            'Pesanan kasir #'.$order->order_number.' berhasil dibuat.',
        );
    }

    public function verifyPayment(
        VerifyOrderPaymentRequest $request,
        Order $order,
        ConfirmQrisPayment $confirmation,
    ): RedirectResponse {
        $admin = $request->user();
        $receivedAmount = $request->integer('received_amount');

        if ($order->order_status === OrderStatus::PaymentReview) {
            throw ValidationException::withMessages([
                'payment' => 'Pesanan ini sudah dibayar dan menunggu tinjauan stok oleh staf.',
            ]);
        }

        $updated = $confirmation->handle($admin, $order, $receivedAmount);

        Log::info('order.audit', [
            'actor_id' => $admin->id,
            'actor_name' => $admin->name,
            'order_id' => $updated->id,
            'order_number' => $updated->order_number,
            'action' => 'payment_verified',
            'payment_method' => $updated->payment_method ?? 'qris',
            'received_amount' => $receivedAmount,
            'new_status' => $updated->order_status->value,
        ]);

        $message = $updated->order_status === OrderStatus::PaymentReview
            ? 'Pembayaran dicatat, namun stok kurang sehingga pesanan masuk tinjauan staf.'
            : 'Pembayaran pesanan #'.$updated->order_number.' berhasil diverifikasi.';

        return to_route('otoms.admin.orders')->with('status', $message);
    }

    public function rejectPayment(RejectOrderPaymentRequest $request, Order $order): RedirectResponse
    {
        $admin = $request->user();
        $reason = trim((string) ($request->validated('reason') ?? '')) ?: 'Pembayaran ditolak atau dibatalkan oleh admin.';

        DB::transaction(function () use ($admin, $order, $reason): void {
            $locked = Order::query()->whereKey($order->getKey())->lockForUpdate()->firstOrFail();

            if (! in_array($locked->order_status, [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview], true)) {
                throw ValidationException::withMessages([
                    'payment' => 'Hanya pesanan yang belum selesai diproses yang dapat ditolak.',
                ]);
            }

            $from = $locked->order_status;
            $now = now();

            $locked->update(['order_status' => OrderStatus::Cancelled]);
            $locked->statusHistory()->create([
                'from_status' => $from,
                'to_status' => OrderStatus::Cancelled,
                'changed_by_user_id' => $admin->id,
                'changed_at' => $now,
                'reason' => $reason,
            ]);

            Log::info('order.audit', [
                'actor_id' => $admin->id,
                'actor_name' => $admin->name,
                'order_id' => $locked->id,
                'order_number' => $locked->order_number,
                'action' => 'payment_rejected',
                'from_status' => $from->value,
                'new_status' => OrderStatus::Cancelled->value,
                'reason' => $reason,
            ]);
        }, attempts: 3);

        return to_route('otoms.admin.orders')->with(
            'status',
            'Pesanan #'.$order->order_number.' dibatalkan.',
        );
    }

    public function receipt(Request $request, Order $order): View
    {
        $order->load([
            'customer',
            'items' => fn ($q) => $q->orderBy('id'),
            'items.variant' => fn ($q) => $q->withTrashed()->with(['menu' => fn ($m) => $m->withTrashed()]),
            'items.toppings',
        ]);

        Log::info('order.audit', [
            'action' => 'view_receipt',
            'order_number' => $order->order_number,
            'user_id' => $request->user()?->id,
        ]);

        return view('otoms.print.order-receipt', [
            'order' => $order,
            'printedAt' => now()->setTimezone(BuildFinanceReport::BUSINESS_TZ),
        ]);
    }

    public function transitionStatus(
        TransitionOrderStatusRequest $request,
        Order $order,
        TransitionOrderStatus $transition,
    ): RedirectResponse {
        $toStatus = OrderStatus::from($request->string('to_status')->value());
        $updated = $transition->handle(
            $request->user(),
            $order,
            $toStatus,
            $request->validated('note'),
        );

        return back()->with(
            'status',
            'Status pesanan #'.$updated->order_number.' diperbarui ke '.$updated->order_status->customerLabel().'.',
        );
    }
}
