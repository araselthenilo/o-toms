<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Laporan Keuangan Ola Toast — {{ $rangeLabel }}</title>
    <style>
        *, *::before, *::after {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            padding: 20px;
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
            font-size: 12px;
            line-height: 1.45;
            color: #2b1a10;
            background: #f5f0e8;
        }

        .toolbar {
            max-width: 1120px;
            margin: 0 auto 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 12px 16px;
            background: #ffffff;
            border: 1px solid #d8bfa4;
            border-radius: 10px;
        }

        .toolbar-info {
            font-size: 12.5px;
            color: #6b523e;
        }

        .toolbar-actions {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
        }

        .btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 8px 16px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            border: 1px solid #472c1b;
            text-decoration: none;
        }

        .btn-primary {
            background: #472c1b;
            color: #fff9ef;
        }

        .btn-secondary {
            background: #ffffff;
            color: #472c1b;
        }

        .sheet {
            max-width: 1120px;
            margin: 0 auto;
            padding: 28px 32px;
            background: #ffffff;
            border: 1px solid #d8bfa4;
            border-radius: 10px;
        }

        .report-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 16px;
            padding-bottom: 14px;
            border-bottom: 2px solid #472c1b;
            margin-bottom: 18px;
        }

        .brand-title {
            margin: 0;
            font-size: 20px;
            font-weight: 800;
            letter-spacing: -0.02em;
            color: #472c1b;
        }

        .brand-subtitle {
            margin: 2px 0 0;
            font-size: 12px;
            color: #6b523e;
        }

        .header-meta {
            text-align: right;
            font-size: 11.5px;
            color: #553f2f;
        }

        .header-meta div + div {
            margin-top: 2px;
        }

        .kpi-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 10px;
            margin-bottom: 14px;
        }

        .kpi-card {
            padding: 10px 12px;
            border: 1px solid #d8bfa4;
            border-radius: 8px;
            background: #fffaf3;
        }

        .kpi-label {
            font-size: 10.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: #7c604a;
        }

        .kpi-value {
            margin-top: 4px;
            font-size: 16px;
            font-weight: 800;
            color: #2b1a10;
        }

        .kpi-sub {
            margin-top: 2px;
            font-size: 11px;
            color: #6b523e;
        }

        .split-row {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            margin-bottom: 14px;
        }

        .note-box {
            margin-bottom: 16px;
            padding: 8px 12px;
            border-left: 3px solid #472c1b;
            background: #faf6f0;
            font-size: 11px;
            color: #5b4534;
        }

        .table-wrap {
            width: 100%;
            overflow-x: auto;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10.5px;
        }

        thead {
            display: table-header-group;
        }

        tr {
            break-inside: avoid;
            page-break-inside: avoid;
        }

        th, td {
            border: 1px solid #d8bfa4;
            padding: 6px 7px;
            text-align: left;
            vertical-align: top;
        }

        th {
            background: #f5eadb;
            color: #3a2315;
            font-weight: 700;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.03em;
        }

        .text-right {
            text-align: right;
            white-space: nowrap;
        }

        .text-center {
            text-align: center;
        }

        .mono {
            font-family: Consolas, 'Courier New', monospace;
            font-size: 10px;
            word-break: break-all;
        }

        .badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 9.5px;
            font-weight: 700;
            border: 1px solid #d8bfa4;
            background: #fff;
        }

        .badge-yes {
            background: #eaf6ec;
            border-color: #9dc9a6;
            color: #1f5c2d;
        }

        .badge-no {
            background: #fdf0ee;
            border-color: #e4b4ad;
            color: #8f2d21;
        }

        .item-line + .item-line {
            margin-top: 3px;
        }

        .topping-text {
            display: block;
            font-size: 9.5px;
            color: #6b523e;
            padding-left: 10px;
        }

        .note-text {
            display: block;
            margin-top: 3px;
            font-size: 9.5px;
            font-style: italic;
            color: #6b523e;
        }

        .report-footer {
            margin-top: 18px;
            padding-top: 10px;
            border-top: 1px solid #d8bfa4;
            display: flex;
            justify-content: space-between;
            font-size: 10.5px;
            color: #6b523e;
        }

        @page {
            size: A4 landscape;
            margin: 12mm;
        }

        @media (max-width: 720px) {
            body {
                padding: 10px;
            }
            .sheet {
                padding: 16px;
            }
            .report-header {
                flex-direction: column;
            }
            .header-meta {
                text-align: left;
            }
            .kpi-grid, .split-row {
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }
        }

        @media print {
            body {
                padding: 0;
                background: #ffffff;
            }

            .no-print {
                display: none !important;
            }

            .sheet {
                max-width: none;
                border: none;
                border-radius: 0;
                padding: 0;
            }

            .table-wrap {
                overflow: visible;
            }

            th {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }

            .kpi-card, .badge-yes, .badge-no, .note-box {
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
    $activeFilters = [];
    if (($filters['sales_channel'] ?? 'all') !== 'all') {
        $activeFilters[] = 'Channel: '.($filters['sales_channel'] === 'on_site' ? 'On-Site (Kasir)' : 'Online');
    }
    if (($filters['payment_method'] ?? 'all') !== 'all') {
        $activeFilters[] = 'Metode: '.($filters['payment_method'] === 'cash' ? 'Tunai' : 'QRIS');
    }
    if (($filters['order_status'] ?? 'all') !== 'all') {
        $statusEnum = \App\Enums\OrderStatus::tryFrom((string) $filters['order_status']);
        $activeFilters[] = 'Status: '.($statusEnum?->customerLabel() ?? $filters['order_status']);
    }
    if (($filters['search'] ?? '') !== '') {
        $activeFilters[] = 'Cari: "'.$filters['search'].'"';
    }
@endphp

    <div class="toolbar no-print">
        <div class="toolbar-info">
            Siap cetak atau simpan sebagai PDF (disarankan orientasi <strong>Landscape</strong>).
        </div>
        <div class="toolbar-actions">
            <button type="button" class="btn btn-primary" onclick="window.print()">Cetak / Simpan PDF</button>
            <button type="button" class="btn btn-secondary" onclick="window.close()">Tutup</button>
        </div>
    </div>

    <main class="sheet">
        <header class="report-header">
            <div>
                <h1 class="brand-title">Ola Toast — Transkrip Laporan Keuangan</h1>
                <p class="brand-subtitle">
                    Periode: <strong>{{ $rangeLabel }}</strong>
                    @if (!empty($activeFilters))
                        · {{ implode(' · ', $activeFilters) }}
                    @endif
                </p>
            </div>
            <div class="header-meta">
                <div><strong>Dicetak:</strong> {{ $generatedAt->format('d M Y, H:i') }} WITA</div>
                <div><strong>Admin:</strong> {{ $adminName }}</div>
                <div><strong>Total Baris:</strong> {{ $orders->count() }} transaksi</div>
            </div>
        </header>

        <section class="kpi-grid" aria-label="Ringkasan KPI Keuangan">
            <div class="kpi-card">
                <div class="kpi-label">Total Omzet Diakui</div>
                <div class="kpi-value">{{ $fmtRp($kpis['totalRevenue']) }}</div>
                <div class="kpi-sub">Periode sebelumnya: {{ $fmtRp($kpis['prevRevenue']) }}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Jumlah Pesanan Lunas</div>
                <div class="kpi-value">{{ $kpis['totalPaidOrders'] }}</div>
                <div class="kpi-sub">Tidak refund &amp; tidak dibatalkan</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Rata-rata Pesanan</div>
                <div class="kpi-value">{{ $fmtRp($kpis['averageOrderValue']) }}</div>
                <div class="kpi-sub">Per transaksi lunas</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Tunai vs QRIS</div>
                <div class="kpi-value" style="font-size: 13px;">{{ $fmtRp($kpis['cashRevenue']) }} / {{ $fmtRp($kpis['qrisRevenue']) }}</div>
                <div class="kpi-sub">{{ $kpis['cashCount'] }} tunai · {{ $kpis['qrisCount'] }} QRIS</div>
            </div>
        </section>

        <section class="split-row" aria-label="Breakdown Channel">
            <div class="kpi-card">
                <div class="kpi-label">Online (Web Customer)</div>
                <div class="kpi-value">{{ $fmtRp($kpis['onlineRevenue']) }}</div>
                <div class="kpi-sub">{{ $kpis['onlineCount'] }} transaksi lunas</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">On-Site (Kasir)</div>
                <div class="kpi-value">{{ $fmtRp($kpis['onSiteRevenue']) }}</div>
                <div class="kpi-sub">{{ $kpis['onSiteCount'] }} transaksi lunas</div>
            </div>
        </section>

        <div class="note-box">
            <strong>Keterangan:</strong> Omzet diakui hanya menghitung pesanan yang memiliki waktu bayar
            (<code>paid_at</code>), tidak direfund (<code>refunded_at</code> kosong), dan tidak berstatus dibatalkan
            pada rentang tanggal pembayaran. Seluruh waktu ditampilkan dalam zona waktu <strong>Asia/Makassar (WITA)</strong>.
        </div>

        <div class="table-wrap">
            <table>
                <thead>
                    <tr>
                        <th style="width: 11%;">Kode Pesanan</th>
                        <th style="width: 10%;">Waktu Pesan (WITA)</th>
                        <th style="width: 10%;">Waktu Bayar (WITA)</th>
                        <th style="width: 10%;">Pelanggan</th>
                        <th style="width: 8%;">Channel / Tipe</th>
                        <th style="width: 6%;">Metode</th>
                        <th style="width: 9%;">Status</th>
                        <th style="width: 19%;">Ringkasan Item</th>
                        <th class="text-right" style="width: 6%;">Ongkir</th>
                        <th class="text-right" style="width: 6%;">Total</th>
                        <th class="text-center" style="width: 5%;">Omzet</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($orders as $order)
                        @php
                            $recognized = $report->isRecognizedRevenue($order);
                            $channelLabel = $order->sales_channel === 'on_site' ? 'On-Site' : 'Online';
                            $fulfillmentLabel = match ($order->fulfillment_type) {
                                'dine_in' => 'Dine-in',
                                'delivery' => 'Delivery',
                                default => 'Pickup',
                            };
                            $paymentLabel = ($order->payment_method ?? 'qris') === 'cash' ? 'Tunai' : 'QRIS';
                        @endphp
                        <tr>
                            <td class="mono">{{ $order->order_number }}</td>
                            <td>{{ $order->created_at ? $order->created_at->setTimezone($tz)->format('d/m/Y H:i') : '-' }}</td>
                            <td>{{ $order->paid_at ? $order->paid_at->setTimezone($tz)->format('d/m/Y H:i') : '-' }}</td>
                            <td>{{ $order->customer?->name ?? 'Pelanggan' }}</td>
                            <td>{{ $channelLabel }}<br><span style="color:#6b523e;">{{ $fulfillmentLabel }}</span></td>
                            <td>{{ $paymentLabel }}</td>
                            <td>{{ $order->order_status->customerLabel() }}</td>
                            <td>
                                @foreach ($order->items as $item)
                                    <div class="item-line">
                                        <strong>{{ $item->quantity }}× {{ $item->menu_name_at_order }}</strong> ({{ $item->size_at_order }})
                                        @if ($item->toppings->isNotEmpty())
                                            <span class="topping-text">
                                                + {{ $item->toppings->map(function ($t): string {
                                                    $name = (string) $t->pivot->getAttribute('topping_name_at_order');
                                                    $qty = (int) $t->pivot->getAttribute('quantity_per_portion');
                                                    return $qty > 1 ? "{$name} x{$qty}" : $name;
                                                })->join(', ') }}
                                            </span>
                                        @endif
                                    </div>
                                @endforeach
                                @if (!empty($order->custom_note))
                                    <span class="note-text">Catatan: {{ $order->custom_note }}</span>
                                @endif
                            </td>
                            <td class="text-right">
                                {{ (int) ($order->delivery_fee ?? 0) > 0 ? $fmtRp((int) $order->delivery_fee) : '-' }}
                            </td>
                            <td class="text-right"><strong>{{ $fmtRp((int) $order->total_price) }}</strong></td>
                            <td class="text-center">
                                <span class="badge {{ $recognized ? 'badge-yes' : 'badge-no' }}">
                                    {{ $recognized ? 'Ya' : 'Tidak' }}
                                </span>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="11" class="text-center" style="padding: 24px; color: #7c604a;">
                                Tidak ada transaksi pada filter dan periode ini.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        <footer class="report-footer">
            <span>Ola Toast — Dokumen Laporan Internal</span>
            <span>Dicetak {{ $generatedAt->format('d M Y, H:i') }} WITA</span>
        </footer>
    </main>
</body>
</html>
