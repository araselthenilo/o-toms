<?php

namespace App\Http\Controllers\Otoms;

use App\Actions\Otoms\StorefrontCatalog;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StorefrontController extends Controller
{
    public function home(Request $request, StorefrontCatalog $catalog): Response
    {
        return Inertia::render('welcome', $catalog->props($request->user()));
    }

    public function services(): Response
    {
        return Inertia::render('storefront/services');
    }

    public function about(): Response
    {
        return Inertia::render('storefront/about');
    }

    public function orders(Request $request): Response
    {
        $customer = $request->user();
        $groups = [
            'unpaid' => ['Belum Bayar', [OrderStatus::AwaitingPayment]],
            'processing' => ['Diproses', [OrderStatus::PaymentReview, OrderStatus::Queued, OrderStatus::Preparing, OrderStatus::Ready]],
            'shipping' => ['Dalam Pengiriman', [OrderStatus::OutForDelivery]],
            'completed' => ['Pesanan Selesai', [OrderStatus::Completed, OrderStatus::Cancelled]],
        ];
        $counts = $this->customerOrders($customer)->toBase()
            ->selectRaw('order_status, count(*) as total')->groupBy('order_status')->pluck('total', 'order_status');
        $tabs = collect($groups)->map(fn (array $group, string $key): array => [
            'key' => $key,
            'label' => $group[0],
            'count' => collect($group[1])->sum(fn (OrderStatus $status): int => (int) $counts->get($status->value, 0)),
        ]);
        $requested = $request->query('status');
        $active = is_string($requested) && isset($groups[$requested])
            ? $requested
            : ($tabs['processing']['count'] ? 'processing' : ($tabs->firstWhere('count', '>', 0)['key'] ?? 'processing'));

        return Inertia::render('storefront/orders', [
            'customerName' => $customer->name,
            'cartCount' => (int) CartItem::query()
                ->join('carts', 'carts.id', '=', 'cart_items.cart_id')
                ->where('carts.customer_user_id', $customer->id)
                ->sum('cart_items.quantity'),
            'tabs' => $tabs->values(),
            'active' => $active,
            'orders' => $this->customerOrders($customer)
                ->whereIn('order_status', $groups[$active][1])
                ->with(['items.variant' => fn ($q) => $q->withTrashed()->with(['menu' => fn ($m) => $m->withTrashed()]), 'items.toppings'])
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->paginate(12)
                ->appends(['status' => $active])
                ->through(function (Order $order): array {
                    $first = $order->items->first();
                    $image = $first?->variant?->menu?->image_path;

                    return [
                        'number' => $order->order_number,
                        'href' => route('otoms.orders.show', $order->order_number, absolute: false),
                        'status' => $order->order_status->customerLabel(),
                        'statusKey' => $order->order_status->value,
                        'fulfillmentType' => $order->fulfillment_type,
                        'paymentMethod' => $order->payment_method,
                        'customNote' => $order->custom_note,
                        'total' => $order->total_price,
                        'placedAt' => $order->created_at?->toIso8601String(),
                        'title' => $first?->menu_name_at_order ?? 'Pesanan Ola Toast',
                        'size' => $first?->size_at_order,
                        'toppings' => $first?->toppings->pluck('pivot.topping_name_at_order')->all() ?? [],
                        'otherItems' => max(0, $order->items->count() - 1),
                        'quantity' => $order->items->sum('quantity'),
                        'image' => $image ? asset($image) : null,
                    ];
                }),
        ]);
    }

    /**
     * @return Builder<Order>
     */
    private function customerOrders(User $customer): Builder
    {
        return Order::query()->where('customer_user_id', $customer->id);
    }

}
