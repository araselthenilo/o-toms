<?php

namespace App\Http\Controllers\Otoms;

use App\Actions\Otoms\ConfirmQrisPayment;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function index(): View
    {
        return view('otoms.payments', [
            'orders' => Order::query()
                ->whereIn('order_status', [OrderStatus::AwaitingPayment, OrderStatus::PaymentReview])
                ->with('customer')
                ->orderBy('created_at')->orderBy('id')
                ->paginate(25),
        ]);
    }

    public function confirm(Request $request, Order $order, ConfirmQrisPayment $confirmation): RedirectResponse
    {
        $data = $request->validate(['received_amount' => ['required', 'integer', 'min:0']]);
        $order = $confirmation->handle($request->user(), $order, (int) $data['received_amount']);

        $message = $order->order_status === OrderStatus::PaymentReview
            ? 'Payment recorded. Stock is short and this order needs staff review.'
            : 'Payment has been verified.';

        return to_route('otoms.admin.payments')->with('status', $message);
    }
}
