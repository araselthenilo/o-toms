<?php

namespace App\Http\Controllers\Otoms;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\CustomerNotification;
use App\Models\Order;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class NotificationController extends Controller
{
    public function index(Request $request): Response
    {
        $feed = $this->feed($request);
        $category = $this->category($request);
        $unread = (clone $feed)->whereNull('read_at')->count();

        return Inertia::render('storefront/notifications', [
            'customerName' => $request->user()->name,
            'category' => $category,
            'unread' => $unread,
            'notifications' => $feed
                ->when($category !== 'all', fn (Builder $query) => $query->where('category', $category))
                ->with('statusChange.order')
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->paginate(12)
                ->appends($category === 'all' ? [] : ['category' => $category])
                ->through($this->present(...)),
        ]);
    }

    public function readAll(Request $request): RedirectResponse
    {
        $this->feed($request)->whereNull('read_at')->update(['read_at' => now()]);

        return $this->returnToFeed($request);
    }

    public function read(Request $request, int $notification): HttpResponse
    {
        $feed = $this->feed($request);
        $item = (clone $feed)->findOrFail($notification);
        $feed->whereKey($item)->whereNull('read_at')->update(['read_at' => now()]);

        if (! $request->boolean('open')) {
            return $this->returnToFeed($request);
        }

        $order = $item->statusChange?->order;
        if ($order) {
            $url = route('otoms.orders.show', $order->order_number);

            return $request->header('X-Inertia') ? Inertia::location($url) : redirect()->to($url);
        }

        return to_route('profile.edit');
    }

    /** @return Builder<CustomerNotification> */
    private function feed(Request $request): Builder
    {
        return CustomerNotification::query()->where('customer_user_id', $request->user()->id);
    }

    private function category(Request $request): string
    {
        $category = $request->query('category');

        return in_array($category, ['order', 'promo', 'account'], true) ? $category : 'all';
    }

    private function returnToFeed(Request $request): RedirectResponse
    {
        $category = $this->category($request);
        $page = $request->integer('page', 1);

        return to_route('otoms.notifications.index', [
            ...($category === 'all' ? [] : ['category' => $category]),
            ...($page > 1 ? ['page' => $page] : []),
        ]);
    }

    /** @return array<string, mixed> */
    private function present(CustomerNotification $notification): array
    {
        $change = $notification->statusChange;
        [$title, $message, $action] = $change
            ? $this->orderMessage($change->order, $change->to_status)
            : ['Profilmu berhasil diperbarui', 'Perubahan profil akunmu sudah disimpan.', 'Buka profil'];

        return [
            'id' => $notification->id,
            'category' => $notification->category,
            'title' => $title,
            'message' => $message,
            'action' => $action,
            'unread' => $notification->read_at === null,
            'timestamp' => $notification->created_at->toIso8601String(),
            'timeLabel' => $notification->created_at->locale('id')->diffForHumans(),
        ];
    }

    /** @return array{string, string, string} */
    private function orderMessage(Order $order, OrderStatus $status): array
    {
        $number = '#'.$order->order_number;

        return match ($status) {
            OrderStatus::AwaitingPayment => ['Pesanan menunggu pembayaran', "Selesaikan pembayaran QRIS untuk pesanan {$number}.", 'Bayar pesanan'],
            OrderStatus::PaymentReview => ['Pembayaran sedang diperiksa', "Pembayaran pesanan {$number} sudah diterima. Tim kami sedang memeriksa ketersediaan pesananmu.", 'Lihat pesanan'],
            OrderStatus::Queued => ['Pesananmu sudah masuk dapur', "Pembayaran pesanan {$number} sudah dikonfirmasi. Tim kami akan menyiapkan toast hangat untukmu.", 'Lihat pesanan'],
            OrderStatus::Preparing => ['Pesananmu sedang dipanggang', "Tim kami sedang menyiapkan toast hangat untuk pesanan {$number}.", 'Lihat pesanan'],
            OrderStatus::Ready => $order->fulfillment_type === 'delivery'
                ? ['Pesananmu siap dikirim', "Pesanan {$number} sudah dikemas dan siap diantar.", 'Lihat pesanan']
                : ['Pesananmu siap diambil', "Pesanan {$number} sudah siap. Tunjukkan nomor pesanan saat mengambilnya.", 'Lihat pesanan'],
            OrderStatus::OutForDelivery => ['Kurir sedang menuju lokasimu', "Pesanan {$number} sedang dalam perjalanan. Pastikan ponselmu aktif.", 'Lihat status'],
            OrderStatus::Completed => ['Pesananmu sudah selesai', "Terima kasih sudah memesan dari Ola Toast. Sampai jumpa di pesanan berikutnya!", 'Lihat pesanan'],
            OrderStatus::Cancelled => ['Pesanan dibatalkan', "Pesanan {$number} sudah dibatalkan. Buka detail untuk melihat statusnya.", 'Lihat pesanan'],
        };
    }
}
