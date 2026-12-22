<?php

namespace App\Http\Controllers\Otoms;

use App\Actions\Otoms\CheckoutCart;
use App\Actions\Otoms\ManageCart;
use App\Actions\Otoms\StorefrontCatalog;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Topping;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class ShopController extends Controller
{
    public function index(Request $request, StorefrontCatalog $catalog): Response
    {
        return Inertia::render('storefront/products', $catalog->props($request->user()));
    }

    public function cart(Request $request, ManageCart $carts): Response
    {
        $lines = $carts->forCustomer($request->user())->items()
            ->with(['variant' => fn ($q) => $q->withTrashed()->with(['menu' => fn ($m) => $m->withTrashed()]), 'toppings'])
            ->orderBy('id')
            ->get();

        return Inertia::render('storefront/cart', [
            'lines' => $lines->map(function (CartItem $line): array {
                $variant = $line->variant;
                $menu = $variant?->menu;
                $unavailable = ! $variant
                    || $variant->trashed()
                    || ! $menu
                    || $menu->trashed()
                    || ! $menu->is_active
                    || $variant->is_sold_out
                    || $line->toppings->contains(fn (Topping $topping): bool => $topping->trashed() || ! $topping->is_active);

                return [
                    'id' => $line->id,
                    'name' => $menu?->name ?? 'Menu tidak tersedia',
                    'size' => $variant?->size ?? '-',
                    'image' => $menu?->image_path ? asset($menu->image_path) : null,
                    'toppings' => $line->toppings->pluck('name'),
                    'quantity' => $line->quantity,
                    'selected' => $unavailable ? false : $line->is_selected,
                    'available' => $unavailable ? 0 : min(99, $variant->stock_qty),
                    'total' => $line->quantity * $line->unitPrice(),
                ];
            }),
            'requestId' => old('request_id', (string) Str::uuid()),
            'customerName' => $request->user()->name,
            'openCheckoutLine' => $request->query('checkout_line') === null ? null : $request->integer('checkout_line'),
        ]);
    }

    public function add(Request $request, ManageCart $carts): RedirectResponse
    {
        $data = $request->validate([
            'variant_id' => ['required', 'integer', 'exists:menu_variants,id'],
            'quantity' => ['required', 'integer', 'between:1,99'],
            'topping_ids' => ['sometimes', 'array', 'max:30'],
            'topping_ids.*' => ['required', 'integer', 'distinct'],
            'open_checkout' => ['sometimes', 'boolean'],
        ]);

        $line = $carts->add($request->user(), (int) $data['variant_id'], (int) $data['quantity'], array_values(array_map(intval(...), $data['topping_ids'] ?? [])));

        return to_route('otoms.cart', $request->boolean('open_checkout') ? ['checkout_line' => $line->id] : [])
            ->with('status', 'Added to your cart.');
    }

    public function change(Request $request, ManageCart $carts, int $line): RedirectResponse
    {
        $data = $request->validate([
            'quantity' => ['required', 'integer', 'between:0,99'],
            'is_selected' => ['sometimes', 'boolean'],
        ]);

        $carts->change($request->user(), $line, (int) $data['quantity'], $request->boolean('is_selected'));

        return to_route('otoms.cart')->with('status', (int) $data['quantity'] === 0 ? 'Item removed.' : 'Cart updated.');
    }

    public function checkout(Request $request, CheckoutCart $checkout): HttpResponse
    {
        $data = $request->validate([
            'request_id' => ['required', 'uuid'],
            'line_ids' => ['sometimes', 'array', 'max:100'],
            'line_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'fulfillment_type' => ['required', 'in:pickup,delivery'],
            'delivery_address' => ['required_if:fulfillment_type,delivery', 'nullable', 'string', 'max:1000'],
            'delivery_phone' => ['required_if:fulfillment_type,delivery', 'nullable', 'string', 'max:32'],
            'custom_note' => ['nullable', 'string', 'max:500'],
        ]);

        $order = $checkout->handle($request->user(), $data);

        if ($request->header('X-Inertia')) {
            return Inertia::location(route('otoms.orders.show', $order->order_number));
        }

        return to_route('otoms.orders.show', $order->order_number);
    }

    public function show(Request $request, Order $order): View
    {
        abort_unless($order->customer_user_id === $request->user()->id, 404);

        $qrisPath = config('otoms.qris_image');
        $awaiting = $order->order_status === OrderStatus::AwaitingPayment;

        return view('otoms.order', [
            'order' => $order->load('items.toppings'),
            'qrisPath' => $qrisPath,
            'awaiting' => $awaiting,
            'demo' => $awaiting && ! $qrisPath && app()->environment('local', 'testing'),
            'statusLabel' => $order->order_status->customerLabel(),
        ]);
    }
}
