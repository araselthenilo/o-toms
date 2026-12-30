import { Head, Link, router } from '@inertiajs/react';
import { Download, Eye, Filter, Printer, Receipt, Search, Store } from 'lucide-react';
import { type FormEvent, useCallback, useState } from 'react';
import {
    RevenueTrendChart,
    type TrendPoint,
} from '@/components/admin/revenue-trend-chart';
import { LiveSyncToast } from '@/components/live-sync-toast';
import {
    getTodayWita,
    OlaDatePicker,
    shiftIsoDate,
} from '@/components/ola-date-picker';
import { OlaSelect } from '@/components/ola-select';
import { formatRupiah } from '@/components/storefront/product-card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useLiveSync } from '@/hooks/use-live-sync';
import { AdminLayout } from '@/layouts/admin-layout';

type OrderItemDetail = {
    id: number;
    menuName: string;
    size: string;
    quantity: number;
    unitPrice: number;
    subtotalPrice: number;
    toppings: { name: string; qty: number; unitPrice: number }[];
};

type TimelineEvent = {
    id: number;
    fromStatus: string | null;
    toStatus: string;
    actorName: string;
    changedAt: string | null;
    reason: string | null;
};

type FinanceOrder = {
    id: number;
    orderNumber: string;
    salesChannel: 'online' | 'on_site';
    fulfillmentType: 'pickup' | 'delivery' | 'dine_in';
    paymentMethod: 'cash' | 'qris' | string;
    orderStatus: string;
    statusLabel: string;
    customerName: string;
    deliveryPhone: string | null;
    deliveryAddress: string | null;
    customNote: string | null;
    totalPrice: number;
    paidAt: string | null;
    refundedAt: string | null;
    createdAt: string | null;
    itemCount: number;
    items: OrderItemDetail[];
    timeline: TimelineEvent[];
};

type Props = {
    filters: {
        period: 'daily' | 'monthly' | 'custom';
        date_from: string;
        date_to: string;
        sales_channel: 'all' | 'online' | 'on_site';
        payment_method: 'all' | 'cash' | 'qris';
        order_status: string;
        search: string;
    };
    rangeLabel: string;
    kpis: {
        totalRevenue: number;
        totalPaidOrders: number;
        averageOrderValue: number;
        prevRevenue: number;
        deltaPercent: number;
        cashRevenue: number;
        cashCount: number;
        qrisRevenue: number;
        qrisCount: number;
        onlineRevenue: number;
        onlineCount: number;
        onSiteRevenue: number;
        onSiteCount: number;
    };
    trend: TrendPoint[];
    orders: {
        data: FinanceOrder[];
        prev_page_url: string | null;
        next_page_url: string | null;
        current_page: number;
        last_page: number;
    };
};

const orderDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
});

function statusBadgeClass(status: string): string {
    if (status === 'completed') return 'is-ok';
    if (status === 'cancelled') return 'is-out';
    if (status === 'awaiting_payment' || status === 'payment_review') {
        return 'is-low';
    }
    return 'is-muted';
}

function getPresetDateRange(period: 'daily' | 'monthly'): {
    from: string;
    to: string;
} {
    const today = getTodayWita();
    if (period === 'monthly') {
        const year = today.slice(0, 4);
        return {
            from: `${year}-01-01`,
            to: `${year}-12-31`,
        };
    }

    return {
        from: shiftIsoDate(today, -6),
        to: today,
    };
}

export default function AdminFinance({
    filters,
    rangeLabel,
    kpis,
    trend,
    orders,
}: Props) {
    const [period, setPeriod] = useState(filters.period);
    const [dateFrom, setDateFrom] = useState(
        () =>
            filters.date_from ||
            getPresetDateRange(
                filters.period === 'monthly' ? 'monthly' : 'daily',
            ).from,
    );
    const [dateTo, setDateTo] = useState(
        () =>
            filters.date_to ||
            getPresetDateRange(
                filters.period === 'monthly' ? 'monthly' : 'daily',
            ).to,
    );
    const [channel, setChannel] = useState(filters.sales_channel);
    const [payment, setPayment] = useState(filters.payment_method);
    const [status, setStatus] = useState(filters.order_status);
    const [search, setSearch] = useState(filters.search);
    const [detailOrder, setDetailOrder] = useState<FinanceOrder | null>(null);
    const [openDropdownCount, setOpenDropdownCount] = useState(0);

    const handleDropdownOpenChange = useCallback((isOpen: boolean) => {
        setOpenDropdownCount((count) => Math.max(0, count + (isOpen ? 1 : -1)));
    }, []);

    const liveSignature = [
        kpis.totalPaidOrders,
        kpis.totalRevenue,
        orders.data.length,
        orders.data
            .map(
                (order) =>
                    `${order.id}:${order.orderStatus}:${order.paidAt ?? ''}`,
            )
            .join('|'),
    ].join('::');

    const sync = useLiveSync({
        only: ['kpis', 'trend', 'orders', 'rangeLabel'],
        signature: liveSignature,
        intervalMs: 20000,
        enabled: detailOrder === null && openDropdownCount === 0,
        changeMessage: {
            title: 'Data Keuangan Diperbarui',
            description: 'Transaksi atau ringkasan omzet terbaru telah dimuat.',
            sound: 'status',
        },
    });

    const queryParams = new URLSearchParams();
    queryParams.set('period', filters.period);
    if (filters.date_from) queryParams.set('date_from', filters.date_from);
    if (filters.date_to) queryParams.set('date_to', filters.date_to);
    if (filters.sales_channel !== 'all') {
        queryParams.set('sales_channel', filters.sales_channel);
    }
    if (filters.payment_method !== 'all') {
        queryParams.set('payment_method', filters.payment_method);
    }
    if (filters.order_status !== 'all') {
        queryParams.set('order_status', filters.order_status);
    }
    if (filters.search.trim()) {
        queryParams.set('search', filters.search.trim());
    }
    const filterQuery = queryParams.toString();
    const exportCsvUrl = filterQuery
        ? `/admin/finance/export?${filterQuery}`
        : '/admin/finance/export';
    const printReportUrl = filterQuery
        ? `/admin/finance/print?${filterQuery}`
        : '/admin/finance/print';

    function handlePeriodChange(nextPeriod: 'daily' | 'monthly' | 'custom') {
        setPeriod(nextPeriod);
        if (nextPeriod === 'daily' || nextPeriod === 'monthly') {
            const range = getPresetDateRange(nextPeriod);
            setDateFrom(range.from);
            setDateTo(range.to);
            return;
        }

        if (!dateFrom || !dateTo) {
            const fallback = getPresetDateRange('daily');
            setDateFrom(dateFrom || fallback.from);
            setDateTo(dateTo || fallback.to);
        }
    }

    function applyFilters(event?: FormEvent) {
        if (event) event.preventDefault();
        const isCustom = period === 'custom';
        router.get(
            '/admin/finance',
            {
                period,
                date_from: isCustom ? dateFrom || undefined : undefined,
                date_to: isCustom ? dateTo || undefined : undefined,
                sales_channel: channel !== 'all' ? channel : undefined,
                payment_method: payment !== 'all' ? payment : undefined,
                order_status: status !== 'all' ? status : undefined,
                search: search.trim() || undefined,
            },
            { preserveScroll: true },
        );
    }

    function resetFilters() {
        const defaultRange = getPresetDateRange('daily');
        setPeriod('daily');
        setDateFrom(defaultRange.from);
        setDateTo(defaultRange.to);
        setChannel('all');
        setPayment('all');
        setStatus('all');
        setSearch('');
        router.get('/admin/finance', {}, { preserveScroll: true });
    }

    return (
        <AdminLayout active="finance" title="Keuangan & Laporan">
            <Head title="Keuangan — Admin Ola Toast" />

            {/* Hero PageHeader matching Figma 121:2460 */}
            <section className="ola-admin-hero" aria-labelledby="finance-title">
                <div>
                    <p className="ola-admin-eyebrow">Ringkasan bisnis</p>
                    <h1 id="finance-title" className="ola-admin-title">
                        Keuangan
                    </h1>
                    <p className="ola-admin-subtitle">
                        Laporan omzet harian/bulanan, pemisahan metode bayar,
                        dan riwayat transaksi Ola Toast.
                    </p>
                </div>
                <span className="ola-admin-badge is-low">{rangeLabel}</span>
            </section>

            {/* Espresso Dark Revenue Highlight + Trend Bar Chart (Figma 121:2476) */}
            <section
                className="ola-admin-revenue-banner"
                aria-label="Ringkasan pendapatan periode"
            >
                <div>
                    <p className="ola-admin-revenue-eyebrow">
                        Omzet Diakui ({rangeLabel})
                    </p>
                    <p className="ola-admin-revenue-value">
                        {formatRupiah(kpis.totalRevenue)}
                    </p>
                    <div className="ola-admin-revenue-delta">
                        <span
                            className={`ola-admin-delta-pill${kpis.deltaPercent < 0 ? ' is-down' : ''}`}
                        >
                            {kpis.deltaPercent >= 0 ? '+' : ''}
                            {kpis.deltaPercent}%
                        </span>
                        <span>
                            dibanding periode sebelumnya (
                            {formatRupiah(kpis.prevRevenue)})
                        </span>
                    </div>
                </div>

                <RevenueTrendChart
                    data={trend}
                    ariaLabel="Grafik tren pendapatan"
                />
            </section>

            {/* 3 KPI Summary Cards matching Figma 121:2513 */}
            <section
                className="ola-admin-kpis"
                aria-label="KPI transaksi dan metode pembayaran"
            >
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Total Transaksi</p>
                    <p className="ola-admin-kpi-value">
                        {kpis.totalPaidOrders}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        Rata-rata {formatRupiah(kpis.averageOrderValue)} / order
                    </p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Tunai (Cash)</p>
                    <p className="ola-admin-kpi-value" style={{ fontSize: 36 }}>
                        {formatRupiah(kpis.cashRevenue)}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        {kpis.cashCount} transaksi
                    </p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Non-Tunai (QRIS)</p>
                    <p className="ola-admin-kpi-value" style={{ fontSize: 36 }}>
                        {formatRupiah(kpis.qrisRevenue)}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        {kpis.qrisCount} transaksi
                    </p>
                </article>
            </section>

            {/* Channel Split Cards */}
            <section
                className="ola-admin-split-grid"
                aria-label="Pemisahan channel penjualan"
            >
                <article className="ola-admin-kpi-card" style={{ minHeight: 120 }}>
                    <p className="ola-admin-kpi-label">Online (Web Customer)</p>
                    <p className="ola-admin-kpi-value" style={{ fontSize: 34 }}>
                        {formatRupiah(kpis.onlineRevenue)}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        {kpis.onlineCount} transaksi lunas
                    </p>
                </article>
                <article className="ola-admin-kpi-card" style={{ minHeight: 120 }}>
                    <p className="ola-admin-kpi-label">On-Site (Kasir)</p>
                    <p className="ola-admin-kpi-value" style={{ fontSize: 34 }}>
                        {formatRupiah(kpis.onSiteRevenue)}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        {kpis.onSiteCount} transaksi lunas
                    </p>
                </article>
            </section>

            {/* Filterable Order History Panel */}
            <section
                className={`ola-admin-panel${sync.justUpdated ? ' ola-sync-updated' : ''}`}
            >
                <div className="ola-admin-panel-header">
                    <div>
                        <h2 className="ola-admin-panel-title">
                            Riwayat Transaksi
                        </h2>
                        <p className="ola-admin-panel-meta">
                            Omzet hanya menghitung pesanan lunas, tidak refund,
                            dan tidak dibatalkan.
                        </p>
                    </div>
                    <div className="ola-admin-hero-actions">
                        <a
                            href={exportCsvUrl}
                            className="ola-admin-btn-outline"
                            style={{ minHeight: 40, padding: '0 16px', fontSize: 13 }}
                            download
                        >
                            <Download size={15} />
                            <span>Ekspor CSV</span>
                        </a>
                        <a
                            href={printReportUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ola-admin-btn-primary"
                            style={{ minHeight: 40, padding: '0 16px', fontSize: 13 }}
                        >
                            <Printer size={15} />
                            <span>Cetak / PDF Laporan</span>
                        </a>
                    </div>
                </div>

                <form onSubmit={applyFilters} className="ola-admin-filter-grid">
                    <div className="ola-admin-field">
                        <label htmlFor="fin-period">Periode</label>
                        <OlaSelect
                            id="fin-period"
                            value={period}
                            onOpenChange={handleDropdownOpenChange}
                            onValueChange={(value) =>
                                handlePeriodChange(
                                    value as 'daily' | 'monthly' | 'custom',
                                )
                            }
                            options={[
                                { value: 'daily', label: 'Harian (7 Hari)' },
                                { value: 'monthly', label: 'Bulanan' },
                                { value: 'custom', label: 'Kustom Tanggal' },
                            ]}
                        />
                    </div>
                    <div className="ola-admin-field">
                        <label htmlFor="fin-from">Dari Tanggal</label>
                        <OlaDatePicker
                            id="fin-from"
                            value={dateFrom}
                            max={
                                period === 'custom' && dateTo
                                    ? dateTo
                                    : undefined
                            }
                            disabled={period !== 'custom'}
                            disabledTitle="Pilih periode Kustom untuk mengubah tanggal secara manual"
                            onOpenChange={handleDropdownOpenChange}
                            onChange={(nextFrom) => {
                                setDateFrom(nextFrom);
                                if (dateTo && nextFrom > dateTo) {
                                    setDateTo(nextFrom);
                                }
                            }}
                        />
                    </div>
                    <div className="ola-admin-field">
                        <label htmlFor="fin-to">Sampai Tanggal</label>
                        <OlaDatePicker
                            id="fin-to"
                            value={dateTo}
                            min={
                                period === 'custom' && dateFrom
                                    ? dateFrom
                                    : undefined
                            }
                            disabled={period !== 'custom'}
                            disabledTitle="Pilih periode Kustom untuk mengubah tanggal secara manual"
                            onOpenChange={handleDropdownOpenChange}
                            onChange={(nextTo) => {
                                setDateTo(nextTo);
                                if (dateFrom && nextTo < dateFrom) {
                                    setDateFrom(nextTo);
                                }
                            }}
                        />
                    </div>
                    <div className="ola-admin-field">
                        <label htmlFor="fin-channel">Channel</label>
                        <OlaSelect
                            id="fin-channel"
                            value={channel}
                            onOpenChange={handleDropdownOpenChange}
                            onValueChange={(value) =>
                                setChannel(value as 'all' | 'online' | 'on_site')
                            }
                            options={[
                                { value: 'all', label: 'Semua Channel' },
                                { value: 'online', label: 'Online' },
                                { value: 'on_site', label: 'Kasir (On-Site)' },
                            ]}
                        />
                    </div>
                    <div className="ola-admin-field">
                        <label htmlFor="fin-payment">Metode</label>
                        <OlaSelect
                            id="fin-payment"
                            value={payment}
                            onOpenChange={handleDropdownOpenChange}
                            onValueChange={(value) =>
                                setPayment(value as 'all' | 'cash' | 'qris')
                            }
                            options={[
                                { value: 'all', label: 'Semua Metode' },
                                { value: 'cash', label: 'Tunai' },
                                { value: 'qris', label: 'QRIS' },
                            ]}
                        />
                    </div>
                    <div className="ola-admin-field">
                        <label htmlFor="fin-status">Status</label>
                        <OlaSelect
                            id="fin-status"
                            value={status}
                            onOpenChange={handleDropdownOpenChange}
                            onValueChange={setStatus}
                            options={[
                                { value: 'all', label: 'Semua Status' },
                                {
                                    value: 'awaiting_payment',
                                    label: 'Menunggu Bayar',
                                },
                                {
                                    value: 'payment_review',
                                    label: 'Tinjauan Stok',
                                },
                                { value: 'queued', label: 'Antrian Dapur' },
                                { value: 'preparing', label: 'Dipanggang' },
                                { value: 'ready', label: 'Siap' },
                                {
                                    value: 'out_for_delivery',
                                    label: 'Dalam Pengiriman',
                                },
                                { value: 'completed', label: 'Selesai' },
                                { value: 'cancelled', label: 'Dibatalkan' },
                            ]}
                        />
                    </div>
                    <div className="ola-admin-field">
                        <label htmlFor="fin-search">Cari</label>
                        <div style={{ position: 'relative' }}>
                            <Search
                                size={15}
                                style={{
                                    position: 'absolute',
                                    left: 12,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    color: 'var(--ola-muted)',
                                }}
                            />
                            <input
                                id="fin-search"
                                type="text"
                                className="ola-admin-input"
                                style={{ paddingLeft: 34 }}
                                placeholder="No. pesanan / nama"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            style={{ minHeight: 42, padding: '0 18px', flex: 1 }}
                        >
                            <Filter size={15} />
                            <span>Terapkan</span>
                        </button>
                        <button
                            type="button"
                            className="ola-admin-btn-outline"
                            style={{ minHeight: 42, padding: '0 14px' }}
                            onClick={resetFilters}
                        >
                            Reset
                        </button>
                    </div>
                </form>

                <div className="ola-admin-table-wrap">
                    <table className="ola-admin-table">
                        <thead>
                            <tr>
                                <th>Pesanan</th>
                                <th>Pelanggan</th>
                                <th>Channel &amp; Bayar</th>
                                <th>Status</th>
                                <th>Total</th>
                                <th>Detail</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.data.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={6}
                                        style={{
                                            textAlign: 'center',
                                            padding: 36,
                                            color: 'var(--ola-muted)',
                                        }}
                                    >
                                        Tidak ada transaksi pada filter ini.
                                    </td>
                                </tr>
                            )}
                            {orders.data.map((order) => (
                                <tr key={order.id}>
                                    <td>
                                        <strong>#{order.orderNumber}</strong>
                                        <p className="ola-admin-menu-sub">
                                            {order.createdAt
                                                ? orderDate.format(
                                                      new Date(order.createdAt),
                                                  )
                                                : '-'}
                                        </p>
                                    </td>
                                    <td>
                                        <strong>{order.customerName}</strong>
                                        <p className="ola-admin-menu-sub">
                                            {order.itemCount} item
                                        </p>
                                    </td>
                                    <td>
                                        <div
                                            style={{
                                                display: 'flex',
                                                gap: 6,
                                                flexWrap: 'wrap',
                                            }}
                                        >
                                            <span className="ola-admin-badge is-muted">
                                                {order.salesChannel ===
                                                'on_site' ? (
                                                    <>
                                                        <Store
                                                            size={10}
                                                            style={{
                                                                marginRight: 3,
                                                            }}
                                                        />
                                                        Kasir
                                                    </>
                                                ) : (
                                                    'Online'
                                                )}
                                            </span>
                                            <span className="ola-admin-badge is-muted">
                                                {order.paymentMethod === 'cash'
                                                    ? 'Tunai'
                                                    : 'QRIS'}
                                            </span>
                                        </div>
                                    </td>
                                    <td>
                                        <span
                                            className={`ola-admin-badge ${statusBadgeClass(order.orderStatus)}`}
                                        >
                                            {order.statusLabel}
                                        </span>
                                    </td>
                                    <td>
                                        <strong>
                                            {formatRupiah(order.totalPrice)}
                                        </strong>
                                    </td>
                                    <td>
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 6,
                                                flexWrap: 'wrap',
                                            }}
                                        >
                                            <button
                                                type="button"
                                                className="ola-admin-btn-outline"
                                                style={{
                                                    minHeight: 34,
                                                    padding: '0 12px',
                                                    fontSize: 12.5,
                                                }}
                                                onClick={() =>
                                                    setDetailOrder(order)
                                                }
                                            >
                                                <Eye size={14} />
                                                <span>Lihat</span>
                                            </button>
                                            <a
                                                href={`/admin/orders/${order.orderNumber}/receipt`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="ola-admin-btn-ghost"
                                                style={{
                                                    minHeight: 34,
                                                    padding: '0 10px',
                                                    fontSize: 12.5,
                                                }}
                                                title={`Lihat / cetak struk #${order.orderNumber}`}
                                                aria-label={`Lihat / cetak struk pesanan ${order.orderNumber}`}
                                            >
                                                <Receipt size={14} />
                                            </a>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {(orders.prev_page_url || orders.next_page_url) && (
                    <div
                        style={{
                            padding: '16px 26px',
                            borderTop: '1.5px solid var(--ola-border)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                        }}
                    >
                        {orders.prev_page_url ? (
                            <Link
                                href={orders.prev_page_url}
                                className="ola-admin-btn-outline"
                            >
                                Sebelumnya
                            </Link>
                        ) : (
                            <span />
                        )}
                        <span
                            style={{
                                fontSize: 13,
                                color: 'var(--ola-muted)',
                                fontWeight: 600,
                            }}
                        >
                            Halaman {orders.current_page} dari{' '}
                            {orders.last_page}
                        </span>
                        {orders.next_page_url ? (
                            <Link
                                href={orders.next_page_url}
                                className="ola-admin-btn-outline"
                            >
                                Berikutnya
                            </Link>
                        ) : (
                            <span />
                        )}
                    </div>
                )}
            </section>

            {/* Order Detail Modal (items, toppings, custom_note, status timeline) */}
            <Dialog
                open={detailOrder !== null}
                onOpenChange={(open) => !open && setDetailOrder(null)}
            >
                <DialogContent
                    className="ola-admin-dialog"
                    style={{ maxWidth: 600, maxHeight: '90vh', overflowY: 'auto' }}
                >
                    <DialogHeader>
                        <DialogTitle>
                            Detail #{detailOrder?.orderNumber}
                        </DialogTitle>
                        <DialogDescription>
                            {detailOrder?.customerName} ·{' '}
                            {detailOrder?.salesChannel === 'on_site'
                                ? 'Kasir (On-Site)'
                                : 'Online'}{' '}
                            ·{' '}
                            {detailOrder?.paymentMethod === 'cash'
                                ? 'Tunai'
                                : 'QRIS'}
                        </DialogDescription>
                    </DialogHeader>

                    {detailOrder && (
                        <div className="flex flex-col gap-4">
                            <div className="ola-admin-order-items">
                                {detailOrder.items.map((item) => (
                                    <div
                                        key={item.id}
                                        className="ola-admin-order-item-line"
                                    >
                                        <span>
                                            <strong>
                                                {item.quantity}× {item.menuName}
                                            </strong>{' '}
                                            ({item.size})
                                            {item.toppings.length > 0 && (
                                                <span
                                                    style={{
                                                        display: 'block',
                                                        fontSize: 12,
                                                        color: 'var(--ola-muted)',
                                                    }}
                                                >
                                                    Topping:{' '}
                                                    {item.toppings
                                                        .map((t) => t.name)
                                                        .join(', ')}
                                                </span>
                                            )}
                                        </span>
                                        <strong>
                                            {formatRupiah(item.subtotalPrice)}
                                        </strong>
                                    </div>
                                ))}
                                <div
                                    className="ola-admin-order-item-line"
                                    style={{
                                        paddingTop: 8,
                                        borderTop: '1px solid var(--ola-border)',
                                        fontWeight: 700,
                                    }}
                                >
                                    <span>Total</span>
                                    <span>
                                        {formatRupiah(detailOrder.totalPrice)}
                                    </span>
                                </div>
                            </div>

                            {detailOrder.customNote && (
                                <p
                                    style={{
                                        padding: '8px 12px',
                                        borderRadius: 10,
                                        background: 'var(--ola-gold)',
                                        color: 'var(--ola-brown)',
                                        fontSize: 13,
                                        fontWeight: 700,
                                    }}
                                >
                                    <Receipt
                                        size={13}
                                        style={{
                                            display: 'inline',
                                            marginRight: 5,
                                        }}
                                    />
                                    Catatan: {detailOrder.customNote}
                                </p>
                            )}

                            <div>
                                <p
                                    style={{
                                        fontWeight: 700,
                                        fontSize: 13.5,
                                        marginBottom: 10,
                                    }}
                                >
                                    Riwayat Status
                                </p>
                                <div className="ola-admin-timeline">
                                    {detailOrder.timeline.map((event) => (
                                        <div
                                            key={event.id}
                                            className="ola-admin-timeline-item"
                                        >
                                            <strong>{event.toStatus}</strong>
                                            <span
                                                style={{
                                                    color: 'var(--ola-muted)',
                                                }}
                                            >
                                                {' '}
                                                · {event.actorName}
                                                {event.changedAt
                                                    ? ` · ${orderDate.format(new Date(event.changedAt))}`
                                                    : ''}
                                            </span>
                                            {event.reason && (
                                                <p
                                                    style={{
                                                        fontSize: 12,
                                                        color: 'var(--ola-muted)',
                                                    }}
                                                >
                                                    {event.reason}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'flex-end',
                                    paddingTop: 4,
                                }}
                            >
                                <a
                                    href={`/admin/orders/${detailOrder.orderNumber}/receipt`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ola-admin-btn-primary"
                                    style={{
                                        minHeight: 40,
                                        padding: '0 18px',
                                        fontSize: 13.5,
                                    }}
                                >
                                    <Receipt size={15} />
                                    <span>Lihat / Cetak Struk</span>
                                </a>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
            <LiveSyncToast
                notice={sync.notice}
                onDismiss={sync.dismissToast}
            />
        </AdminLayout>
    );
}
