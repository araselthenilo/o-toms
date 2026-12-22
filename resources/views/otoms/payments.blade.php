<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Verifikasi Pembayaran QRIS — Admin Ola Toast</title>
    <style>
        body {
            margin: 0;
            background: #fff2e1;
            color: #472c1b;
            font-family: 'DM Sans', system-ui, sans-serif;
            padding: 32px 16px;
        }
        .wrap { max-width: 900px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
        .hero {
            background: #fff9ef;
            border: 2.5px solid #472c1b;
            border-radius: 24px;
            box-shadow: 7px 7px 0 #472c1b;
            padding: 28px 32px;
            display: flex;
            flex-wrap: wrap;
            align-items: flex-end;
            justify-content: space-between;
            gap: 16px;
        }
        .eyebrow { margin: 0; font-size: 12px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #b84232; }
        h1 { margin: 6px 0 0; font-size: 36px; line-height: 1.05; text-transform: uppercase; }
        .card {
            background: #fff9ef;
            border: 1.5px solid #d8bfa4;
            border-radius: 20px;
            padding: 22px 24px;
            display: flex;
            flex-direction: column;
            gap: 14px;
        }
        .summary { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
        .muted { color: #80634c; font-size: 14px; margin: 4px 0 0; }
        .notice {
            margin: 0;
            padding: 10px 14px;
            border-radius: 12px;
            background: #f4d678;
            color: #472c1b;
            font-weight: 700;
            font-size: 13.5px;
        }
        .status {
            padding: 12px 16px;
            border-radius: 14px;
            background: #dff0dc;
            color: #255723;
            font-weight: 700;
            font-size: 14px;
        }
        .row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
        label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 700; }
        input {
            min-height: 40px;
            padding: 6px 12px;
            border-radius: 12px;
            border: 1.5px solid #d8bfa4;
            background: #fff;
            color: #472c1b;
            font-size: 14px;
        }
        button, .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 42px;
            padding: 0 20px;
            border-radius: 999px;
            border: 1.5px solid #472c1b;
            background: #472c1b;
            color: #fff2e1;
            font-size: 13.5px;
            font-weight: 700;
            text-decoration: none;
            cursor: pointer;
            box-shadow: 0 4px 0 #d8bfa4;
        }
        .btn-outline { background: transparent; color: #472c1b; box-shadow: none; }
    </style>
</head>
<body>
    <div class="wrap">
        <div class="hero">
            <div>
                <p class="eyebrow">Ola Toast · Verifikasi</p>
                <h1>Verifikasi QRIS</h1>
                <p class="muted">Daftar pembayaran QRIS yang menunggu konfirmasi admin.</p>
            </div>
            <a href="{{ route('otoms.admin.orders') }}" class="btn btn-outline">Buka Manajemen Pesanan</a>
        </div>

        @if (session('status'))
            <div class="status">{{ session('status') }}</div>
        @endif

        @forelse ($orders as $order)
            <article class="card">
                <div class="summary">
                    <div>
                        <strong style="font-size: 17px;">#{{ $order->order_number }}</strong>
                        <p class="muted">{{ $order->customer->name }} · {{ ucfirst($order->fulfillment_type) }}</p>
                    </div>
                    <strong style="font-size: 20px;">Rp{{ number_format($order->total_price, 0, ',', '.') }}</strong>
                </div>
                @if ($order->order_status === \App\Enums\OrderStatus::PaymentReview)
                    <p class="notice">Pembayaran tercatat. Pesanan ini memerlukan tinjauan stok oleh staf.</p>
                @else
                    <form method="POST" action="{{ route('otoms.admin.payments.confirm', $order->order_number) }}" class="row">
                        @csrf
                        <label>
                            Nominal diterima (Rp)
                            <input type="number" name="received_amount" min="0" step="1" value="{{ $order->total_price }}" required>
                        </label>
                        <button type="submit">Verifikasi Pembayaran</button>
                    </form>
                @endif
            </article>
        @empty
            <div class="card">
                <p class="muted" style="margin: 0; text-align: center;">Tidak ada pembayaran QRIS yang menunggu verifikasi.</p>
            </div>
        @endforelse

        @if ($orders->hasPages())
            <nav class="row" aria-label="Payment pages" style="justify-content: space-between;">
                @if ($orders->previousPageUrl()) <a class="btn btn-outline" href="{{ $orders->previousPageUrl() }}">Sebelumnya</a> @else <span></span> @endif
                <span class="muted">Halaman {{ $orders->currentPage() }} dari {{ $orders->lastPage() }}</span>
                @if ($orders->nextPageUrl()) <a class="btn btn-outline" href="{{ $orders->nextPageUrl() }}">Berikutnya</a> @else <span></span> @endif
            </nav>
        @endif
    </div>
</body>
</html>
