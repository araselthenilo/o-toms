<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Struk #{{ $order->order_number }} — Ola Toast</title>
    <style>
        *, *::before, *::after {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            padding: 20px 12px 32px;
            font-family: Consolas, 'Courier New', monospace;
            font-size: 12px;
            line-height: 1.45;
            color: #1c130d;
            background: #f5f0e8;
        }

        .toolbar {
            max-width: 340px;
            margin: 0 auto 14px;
            display: flex;
            gap: 8px;
            justify-content: center;
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
        }

        .btn {
            flex: 1;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 9px 12px;
            border-radius: 8px;
            font-size: 12.5px;
            font-weight: 700;
            cursor: pointer;
            border: 1px solid #472c1b;
        }

        .btn-primary {
            background: #472c1b;
            color: #fff9ef;
        }

        .btn-secondary {
            background: #ffffff;
            color: #472c1b;
            flex: 0 0 auto;
            padding-inline: 16px;
        }

        .receipt {
            width: 100%;
            max-width: 340px;
            margin: 0 auto;
            padding: 20px 18px;
            background: #ffffff;
            border: 1px solid #d8bfa4;
            border-radius: 8px;
            box-shadow: 0 6px 24px rgba(71, 44, 27, 0.08);
        }

        .center {
            text-align: center;
        }

        .brand {
            margin: 0;
            font-size: 20px;
            font-weight: 900;
            letter-spacing: 0.08em;
            color: #1c130d;
        }

        .brand-tag {
            margin: 2px 0 0;
            font-size: 10.5px;
            letter-spacing: 0.06em;
            text-transform: uppercase;
            color: #5c4636;
        }

        .divider {
            margin: 12px 0;
            border: 0;
            border-top: 1px dashed #6b523e;
        }

        .divider-solid {
            margin: 10px 0;
            border: 0;
            border-top: 2px solid #1c130d;
        }

        .meta-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 8px;
            margin-bottom: 3px;
            font-size: 11px;
        }

        .meta-label {
            color: #5c4636;
            flex-shrink: 0;
        }

        .meta-value {
            text-align: right;
            font-weight: 700;
            word-break: break-word;
        }

        .item {
            margin-bottom: 9px;
        }

        .item:last-child {
            margin-bottom: 0;
        }

        .item-top {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 8px;
            font-weight: 700;
        }

        .item-detail {
            font-size: 10.5px;
            color: #4f3b2c;
            padding-left: 14px;
        }

        .topping-line {
            display: flex;
            justify-content: space-between;
            gap: 6px;
            font-size: 10.5px;
            color: #4f3b2c;
            padding-left: 14px;
        }

        .note-box {
            margin-top: 10px;
            padding: 6px 8px;
            border: 1px dashed #8a6e58;
            font-size: 11px;
            word-break: break-word;
        }

        .total-row {
            display: flex;
            justify-content: space-between;
            align-items: baseline;
            font-size: 16px;
            font-weight: 900;
        }

        .pay-status {
            margin-top: 10px;
            padding: 6px 8px;
            text-align: center;
            border: 1px solid #1c130d;
            font-size: 11px;
            font-weight: 700;
        }

        .pay-status.is-paid {
            background: #f0f9f1;
            border-color: #2f6f3e;
            color: #1f542c;
        }

        .pay-status.is-unpaid {
            background: #fff8e6;
            border-color: #9e731b;
            color: #6d4d0e;
        }

        .pay-status.is-cancelled {
            background: #fdf0ee;
            border-color: #9e3123;
            color: #7d2115;
        }

        .footer {
            margin-top: 14px;
            text-align: center;
            font-size: 10.5px;
            color: #5c4636;
        }

        @page {
            size: auto;
            margin: 6mm;
        }

        @media print {
            body {
                padding: 0;
                background: #ffffff;
            }

            .no-print {
                display: none !important;
            }

            .receipt {
                border: none;
                border-radius: 0;
                box-shadow: none;
                padding: 4px 0;
                max-width: 80mm;
            }

            .pay-status {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
        }
    </style>
</head>
<body>
@php
    $tz = \App\Actions\Otoms\BuildFinanceReport::BUSINESS_TZ;
    $fmtRp = fn (int $amount): string => 'Rp'.number_format($amount, 0, ',', '.');
    $channelLabel = $order->sales_channel === 'on_site' ? 'ON-SITE' : 'ONLINE';
    $fulfillmentLabel = match ($order->fulfillment_type) {
        'dine_in' => 'DINE-IN',
        'delivery' => 'DELIVERY',
        default => 'PICKUP',
    };
    $paymentLabel = ($order->payment_method ?? 'qris') === 'cash' ? 'TUNAI' : 'QRIS';
    $deliveryFee = (int) ($order->delivery_fee ?? 0);
    $itemsSubtotal = (int) $order->items->sum('subtotal_price');
@endphp

    <div class="toolbar no-print">
        <button type="button" class="btn btn-primary" onclick="window.print()">Cetak / Simpan Struk</button>
        <button type="button" class="btn btn-secondary" onclick="window.close()">Tutup</button>
    </div>

    <main class="receipt">
        <header class="center">
            <h1 class="brand">OLA TOAST</h1>
            <p class="brand-tag">Struk Pesanan Resmi</p>
        </header>

        <hr class="divider">

        <div>
            <div class="meta-row">
                <span class="meta-label">No. Pesanan</span>
                <span class="meta-value">{{ $order->order_number }}</span>
            </div>
            <div class="meta-row">
                <span class="meta-label">Waktu</span>
                <span class="meta-value">
                    {{ $order->created_at ? $order->created_at->setTimezone($tz)->format('d/m/Y H:i').' WITA' : '-' }}
                </span>
            </div>
            <div class="meta-row">
                <span class="meta-label">Pelanggan</span>
                <span class="meta-value">{{ $order->customer?->name ?? 'Pelanggan' }}</span>
            </div>
            <div class="meta-row">
                <span class="meta-label">Channel</span>
                <span class="meta-value">{{ $channelLabel }}</span>
            </div>
            <div class="meta-row">
                <span class="meta-label">Layanan</span>
                <span class="meta-value">{{ $fulfillmentLabel }}</span>
            </div>
            @if ($order->fulfillment_type === 'delivery')
                @if (!empty($order->delivery_phone))
                    <div class="meta-row">
                        <span class="meta-label">Telepon</span>
                        <span class="meta-value">{{ $order->delivery_phone }}</span>
                    </div>
                @endif
                @if (!empty($order->delivery_address))
                    <div class="meta-row">
                        <span class="meta-label">Alamat</span>
                        <span class="meta-value">{{ $order->delivery_address }}</span>
                    </div>
                @endif
            @endif
            <div class="meta-row">
                <span class="meta-label">Pembayaran</span>
                <span class="meta-value">{{ $paymentLabel }}</span>
            </div>
            <div class="meta-row">
                <span class="meta-label">Status</span>
                <span class="meta-value">{{ $order->order_status->customerLabel() }}</span>
            </div>
        </div>

        <hr class="divider">

        <section aria-label="Rincian Item Pesanan">
            @foreach ($order->items as $item)
                <div class="item">
                    <div class="item-top">
                        <span>{{ $item->quantity }}× {{ $item->menu_name_at_order }} ({{ $item->size_at_order }})</span>
                        <span style="white-space: nowrap;">{{ $fmtRp((int) $item->subtotal_price) }}</span>
                    </div>
                    <div class="item-detail">
                        @ {{ $fmtRp((int) $item->unit_price) }} / porsi
                    </div>
                    @foreach ($item->toppings as $topping)
                        @php
                            $toppingName = (string) $topping->pivot->getAttribute('topping_name_at_order');
                            $qtyPerPortion = (int) $topping->pivot->getAttribute('quantity_per_portion');
                            $toppingPrice = (int) $topping->pivot->getAttribute('unit_price_at_order');
                        @endphp
                        <div class="topping-line">
                            <span>+ {{ $toppingName }}{{ $qtyPerPortion > 1 ? ' ×'.$qtyPerPortion : '' }}</span>
                            <span>{{ $toppingPrice > 0 ? $fmtRp($toppingPrice * $qtyPerPortion) : 'Gratis' }}</span>
                        </div>
                    @endforeach
                </div>
            @endforeach
        </section>

        @if (!empty($order->custom_note))
            <div class="note-box">
                <strong>Catatan:</strong> {{ $order->custom_note }}
            </div>
        @endif

        <hr class="divider">

        @if ($deliveryFee > 0)
            <div class="meta-row">
                <span class="meta-label">Subtotal Item</span>
                <span class="meta-value">{{ $fmtRp($itemsSubtotal) }}</span>
            </div>
            <div class="meta-row">
                <span class="meta-label">Ongkos Kirim</span>
                <span class="meta-value">{{ $fmtRp($deliveryFee) }}</span>
            </div>
        @endif

        <hr class="divider-solid">

        <div class="total-row">
            <span>TOTAL</span>
            <span>{{ $fmtRp((int) $order->total_price) }}</span>
        </div>

        @if ($order->refunded_at)
            <div class="pay-status is-cancelled">
                REFUND<br>
                {{ $order->refunded_at->setTimezone($tz)->format('d/m/Y H:i') }} WITA
            </div>
        @elseif ($order->order_status === \App\Enums\OrderStatus::Cancelled)
            <div class="pay-status is-cancelled">
                PESANAN DIBATALKAN
                @if ($order->paid_at)
                    <br>Sempat dibayar: {{ $order->paid_at->setTimezone($tz)->format('d/m/Y H:i') }} WITA
                @endif
            </div>
        @elseif ($order->paid_at)
            <div class="pay-status is-paid">
                LUNAS ({{ $paymentLabel }})<br>
                {{ $order->paid_at->setTimezone($tz)->format('d/m/Y H:i') }} WITA
            </div>
        @else
            <div class="pay-status is-unpaid">
                BELUM LUNAS ({{ $paymentLabel }})
            </div>
        @endif

        <footer class="footer">
            <div>Terima kasih telah memesan</div>
            <div>di <strong>Ola Toast</strong>!</div>
            <div style="margin-top: 6px; font-size: 9.5px;">
                Dicetak {{ $printedAt->format('d/m/Y H:i') }} WITA
            </div>
        </footer>
    </main>
</body>
</html>
