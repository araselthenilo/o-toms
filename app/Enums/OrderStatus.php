<?php

namespace App\Enums;

enum OrderStatus: string
{
    case AwaitingPayment = 'awaiting_payment';
    case PaymentReview = 'payment_review';
    case Queued = 'queued';
    case Preparing = 'preparing';
    case Ready = 'ready';
    case OutForDelivery = 'out_for_delivery';
    case Completed = 'completed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return ucfirst(str_replace('_', ' ', $this->value));
    }

    public function customerLabel(): string
    {
        return match ($this) {
            self::AwaitingPayment => 'Menunggu pembayaran',
            self::PaymentReview => 'Konfirmasi toko',
            self::Queued => 'Sedang disiapkan',
            self::Preparing => 'Sedang dipanggang',
            self::Ready => 'Siap diambil',
            self::OutForDelivery => 'Dalam pengiriman',
            self::Completed => 'Pesanan selesai',
            self::Cancelled => 'Pesanan dibatalkan',
        };
    }
}
