<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $awaiting ? 'Pembayaran QRIS' : 'Detail Pesanan' }} · Ola Toast</title>
    @fonts
    @vite('resources/css/app.css')
</head>
<body class="ola-qris">
    <main class="ola-qris-card">
        <header class="ola-qris-status">
            <p class="ola-qris-label">{{ $demo ? 'Batas waktu pembayaran' : 'Status pembayaran' }}</p>
            @if ($demo)
                <strong data-demo-timer>00.00.10.21</strong>
            @else
                <strong>{{ $statusLabel }}</strong>
            @endif
        </header>
        <div class="ola-qris-body">
            <p class="ola-qris-label">{{ $awaiting ? 'Pembayaran QRIS' : 'Pesanan Ola Toast' }}</p>
            <h1>{{ $awaiting ? 'Lakukan Pembayaran Melalui QR Code Ini' : 'Detail Pesanan' }}</h1>
            @if ($awaiting)
                <p class="ola-qris-description">Pindai menggunakan aplikasi bank atau dompet digital yang mendukung QRIS.</p>
                <div class="ola-qris-code bg-white p-3 rounded-xl inline-flex items-center justify-center">
                    @if ($qrisUrl)
                        <img
                            src="{{ $qrisUrl }}"
                            alt="Kode pembayaran QRIS Ola Toast"
                            class="block h-auto w-full max-w-[260px] object-contain"
                            onerror="this.style.display='none'; this.nextElementSibling.style.display='block';"
                        >
                        <p style="display: none;">Kode QRIS toko belum tersedia. Hubungi kasir untuk melanjutkan.</p>
                    @else
                        <p>Kode QRIS toko belum tersedia. Hubungi kasir untuk melanjutkan.</p>
                    @endif
                </div>
            @elseif ($order->order_status === \App\Enums\OrderStatus::PaymentReview)
                <p class="ola-qris-description">Pembayaran diterima. Toko sedang memeriksa ketersediaan pesananmu.</p>
            @endif
            <dl class="ola-qris-summary">
                <div><dt class="ola-qris-label">Total pembayaran</dt><dd>Rp{{ number_format($order->total_price, 0, ',', '.') }}</dd></div>
                <div><dt class="ola-qris-label">ID transaksi</dt><dd>{{ $order->order_number }}</dd></div>
            </dl>
            <div class="ola-qris-actions">
                <a href="{{ route('otoms.orders.index') }}">{{ $awaiting ? 'Bayar Nanti' : 'Kembali ke Pesanan' }}</a>
                @if ($awaiting)
                    <button type="button" class="ola-qris-primary" data-qris-open>Bayar Sekarang</button>
                @endif
            </div>
            @if ($awaiting)
                <p class="ola-qris-note">
                    {{ $demo ? 'Halaman ini merupakan simulasi antarmuka. Tidak ada transaksi QRIS nyata yang diproses.' : 'Pesanan dilanjutkan setelah kasir memverifikasi pembayaran.' }}
                </p>
                <dialog class="ola-qris-dialog" aria-labelledby="qris-dialog-title">
                    <h2 id="qris-dialog-title">{{ $demo ? 'Simulasi pembayaran QRIS' : 'Konfirmasi pembayaran QRIS' }}</h2>
                    <p>{{ $demo ? 'Kode contoh ini hanya untuk pratinjau. Status pesanan dapat diperbarui oleh kasir demo.' : ($qrisPath ? 'Selesaikan pembayaran melalui aplikasi yang mendukung QRIS. Setelah itu, periksa status pesananmu.' : 'Kode QRIS toko belum tersedia. Hubungi kasir untuk melanjutkan.') }}</p>
                    @include('otoms.order-items')
                    <div class="ola-qris-actions">
                        <form method="dialog"><button type="submit">Tutup</button></form>
                        <a class="ola-qris-primary" href="{{ route('otoms.orders.show', $order->order_number) }}">Periksa Status</a>
                    </div>
                </dialog>
            @else
                @include('otoms.order-items')
            @endif
        </div>
    </main>
    @if ($awaiting)
        <script>
            const trigger = document.querySelector('[data-qris-open]');
            trigger.addEventListener('click', () => document.querySelector('.ola-qris-dialog').showModal());
            const timer = document.querySelector('[data-demo-timer]');
            if (timer) {
                const ends = Date.now() + 621000;
                const interval = window.setInterval(() => {
                    const seconds = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
                    timer.textContent = [0, 0, Math.floor(seconds / 60), seconds % 60]
                        .map(value => String(value).padStart(2, '0')).join('.');
                    if (!seconds) window.clearInterval(interval);
                }, 1000);
            }
        </script>
    @endif
</body>
</html>
