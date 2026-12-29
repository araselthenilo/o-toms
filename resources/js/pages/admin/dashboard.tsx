import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ClipboardList,
    Flame,
    Search,
    Store,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { formatRupiah } from '@/components/storefront/product-card';
import { AdminLayout } from '@/layouts/admin-layout';

type TrendPoint = {
    key: string;
    label: string;
    fullLabel: string;
    revenue: number;
    count: number;
};

type StockAlert = {
    id: number;
    menuName: string;
    size: string;
    stockQty: number;
    isOut: boolean;
};

type TopMenu = {
    name: string;
    qtySold: number;
    revenue: number;
};

type RecentOrder = {
    id: number;
    orderNumber: string;
    customerName: string;
    salesChannel: 'online' | 'on_site';
    paymentMethod: string;
    orderStatus: string;
    statusLabel: string;
    totalPrice: number;
    itemSummary: string;
    createdAt: string | null;
};

type Props = {
    kpis: {
        todayRevenue: number;
        todayPaidOrders: number;
        yesterdayRevenue: number;
        deltaPercent: number;
        awaitingVerification: number;
        kitchenActive: number;
        deliveryActive: number;
        lowStockCount: number;
        outOfStockCount: number;
        inactiveToppingsCount: number;
    };
    stockAlerts: StockAlert[];
    topMenus: TopMenu[];
    trend7Days: TrendPoint[];
    recentOrders: RecentOrder[];
};

const orderTime = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'short',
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

export default function AdminDashboard({
    kpis,
    stockAlerts,
    topMenus,
    trend7Days,
    recentOrders,
}: Props) {
    const [search, setSearch] = useState('');
    const maxRevenue = Math.max(1, ...trend7Days.map((p) => p.revenue));
    const totalStockIssues = kpis.outOfStockCount + kpis.lowStockCount;
    const totalNeedsAction = kpis.awaitingVerification + kpis.kitchenActive;

    function handleSearch(event: FormEvent) {
        event.preventDefault();
        const trimmed = search.trim();
        router.get(
            '/admin/finance',
            trimmed ? { search: trimmed } : {},
        );
    }

    return (
        <AdminLayout active="dashboard" title="Dashboard Admin">
            <Head title="Dashboard — Admin Ola Toast" />

            {/* Hero Welcome Card matching Figma 121:32 */}
            <section className="ola-admin-hero" aria-labelledby="dash-title">
                <div>
                    <p className="ola-admin-eyebrow">Dapur Ola Toast</p>
                    <h1 id="dash-title" className="ola-admin-title">
                        Selamat Datang, Admin!
                    </h1>
                    <p className="ola-admin-subtitle">
                        Pantau omzet, antrian dapur, dan ketersediaan stok Ola
                        Toast secara real-time.
                    </p>
                </div>

                <form
                    onSubmit={handleSearch}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        width: '100%',
                        maxWidth: 380,
                    }}
                >
                    <div style={{ position: 'relative', flex: 1 }}>
                        <Search
                            size={16}
                            style={{
                                position: 'absolute',
                                left: 14,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: 'var(--ola-muted)',
                            }}
                        />
                        <input
                            type="text"
                            className="ola-admin-input"
                            style={{ paddingLeft: 38, borderRadius: 999 }}
                            placeholder="Cari pesanan atau pelanggan..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <button
                        type="submit"
                        className="ola-admin-btn-primary"
                        style={{ minHeight: 42, padding: '0 18px' }}
                    >
                        Cari
                    </button>
                </form>
            </section>

            {/* Espresso Dark Today Revenue + 7-Day Mini Trend */}
            <section
                className="ola-admin-revenue-banner"
                aria-label="Pendapatan hari ini"
            >
                <div>
                    <p className="ola-admin-revenue-eyebrow">
                        Pendapatan Hari Ini
                    </p>
                    <p className="ola-admin-revenue-value">
                        {formatRupiah(kpis.todayRevenue)}
                    </p>
                    <div className="ola-admin-revenue-delta">
                        <span
                            className={`ola-admin-delta-pill${kpis.deltaPercent < 0 ? ' is-down' : ''}`}
                        >
                            {kpis.deltaPercent >= 0 ? '+' : ''}
                            {kpis.deltaPercent}%
                        </span>
                        <span>
                            dibanding kemarin · {kpis.todayPaidOrders} transaksi
                            lunas
                        </span>
                    </div>
                </div>

                <div
                    className="ola-admin-chart"
                    aria-label="Grafik omzet 7 hari terakhir"
                >
                    {trend7Days.map((point) => {
                        const isPeak =
                            point.revenue > 0 && point.revenue === maxRevenue;
                        const heightPct =
                            point.revenue > 0
                                ? Math.max(
                                      10,
                                      Math.round(
                                          (point.revenue / maxRevenue) * 100,
                                      ),
                                  )
                                : 3;
                        return (
                            <div
                                key={point.key}
                                className="ola-admin-chart-col"
                                title={`${point.fullLabel}: ${formatRupiah(point.revenue)} (${point.count} transaksi)`}
                            >
                                <div
                                    className={`ola-admin-chart-bar${isPeak ? ' is-peak' : ''}`}
                                    style={{ height: `${heightPct}%` }}
                                />
                                <span className="ola-admin-chart-label">
                                    {point.label}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* 2 Operational Alert Cards matching Figma 121:58 */}
            <section className="ola-admin-split-grid">
                <article className="ola-admin-alert-card">
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <span
                            className="ola-admin-kpi-label"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            <AlertTriangle size={15} />
                            Stok Menipis / Habis
                        </span>
                    </div>
                    <div>
                        <p className="ola-admin-kpi-value" style={{ margin: 0 }}>
                            {totalStockIssues} Varian
                        </p>
                        <p className="ola-admin-kpi-meta">
                            {kpis.outOfStockCount} habis · {kpis.lowStockCount}{' '}
                            menipis (1–5 porsi)
                            {kpis.inactiveToppingsCount > 0
                                ? ` · ${kpis.inactiveToppingsCount} topping nonaktif`
                                : ''}
                        </p>
                        {stockAlerts.length > 0 && (
                            <div
                                style={{
                                    marginTop: 12,
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: 6,
                                }}
                            >
                                {stockAlerts.map((alert) => (
                                    <span
                                        key={alert.id}
                                        className={`ola-admin-badge ${alert.isOut ? 'is-out' : 'is-low'}`}
                                    >
                                        {alert.menuName} ({alert.size}):{' '}
                                        {alert.stockQty}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                    <Link href="/admin/stock" className="ola-admin-alert-footer">
                        <span>Lihat &amp; kelola stok</span>
                        <ArrowRight size={16} />
                    </Link>
                </article>

                <article className="ola-admin-alert-card">
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <span
                            className="ola-admin-kpi-label"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            <ClipboardList size={15} />
                            Perlu Diproses
                        </span>
                    </div>
                    <div>
                        <p className="ola-admin-kpi-value" style={{ margin: 0 }}>
                            {totalNeedsAction} Pesanan
                        </p>
                        <p className="ola-admin-kpi-meta">
                            {kpis.awaitingVerification} menunggu verifikasi ·{' '}
                            {kpis.kitchenActive} aktif di dapur (
                            {kpis.deliveryActive} delivery)
                        </p>
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 16,
                            paddingTop: 14,
                            borderTop: '1.5px solid var(--ola-border)',
                        }}
                    >
                        <Link
                            href="/admin/orders?filter=unpaid"
                            className="ola-admin-alert-footer"
                            style={{ paddingTop: 0, borderTop: 'none' }}
                        >
                            <span>Verifikasi bayar</span>
                            <ArrowRight size={15} />
                        </Link>
                        <Link
                            href="/admin/orders?filter=kitchen"
                            className="ola-admin-alert-footer"
                            style={{ paddingTop: 0, borderTop: 'none' }}
                        >
                            <span>Antrian dapur</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>
                </article>
            </section>

            {/* Recent Orders & Top-Selling Menus */}
            <section className="ola-admin-split-grid">
                <div className="ola-admin-panel">
                    <div className="ola-admin-panel-header">
                        <div>
                            <h2
                                className="ola-admin-panel-title"
                                style={{ fontSize: 24 }}
                            >
                                Pesanan Terbaru
                            </h2>
                            <p className="ola-admin-panel-meta">
                                6 pesanan terakhir dari kasir &amp; online.
                            </p>
                        </div>
                        <Link
                            href="/admin/orders"
                            className="ola-admin-btn-outline"
                            style={{ minHeight: 36, fontSize: 12.5 }}
                        >
                            Lihat semua
                        </Link>
                    </div>

                    <div>
                        {recentOrders.length === 0 && (
                            <p
                                style={{
                                    padding: '28px 24px',
                                    color: 'var(--ola-muted)',
                                    textAlign: 'center',
                                }}
                            >
                                Belum ada pesanan masuk.
                            </p>
                        )}
                        {recentOrders.map((order) => (
                            <div
                                key={order.id}
                                style={{
                                    padding: '14px 24px',
                                    borderTop: '1px solid var(--ola-border)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 12,
                                }}
                            >
                                <div style={{ minWidth: 0 }}>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 6,
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <strong style={{ fontSize: 13.5 }}>
                                            #{order.orderNumber}
                                        </strong>
                                        <span className="ola-admin-badge is-muted">
                                            {order.salesChannel === 'on_site' ? (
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
                                        <span
                                            className={`ola-admin-badge ${statusBadgeClass(order.orderStatus)}`}
                                        >
                                            {order.statusLabel}
                                        </span>
                                    </div>
                                    <p className="ola-admin-menu-sub">
                                        {order.customerName} ·{' '}
                                        {order.itemSummary}
                                        {order.createdAt
                                            ? ` · ${orderTime.format(new Date(order.createdAt))}`
                                            : ''}
                                    </p>
                                </div>
                                <strong style={{ whiteSpace: 'nowrap' }}>
                                    {formatRupiah(order.totalPrice)}
                                </strong>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="ola-admin-panel">
                    <div className="ola-admin-panel-header">
                        <div>
                            <h2
                                className="ola-admin-panel-title"
                                style={{
                                    fontSize: 24,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 8,
                                }}
                            >
                                <Flame size={20} color="var(--ola-red)" />
                                Menu Terlaris
                            </h2>
                            <p className="ola-admin-panel-meta">
                                30 hari terakhir (pesanan lunas &amp; tidak
                                batal).
                            </p>
                        </div>
                        <Link
                            href="/admin/finance"
                            className="ola-admin-btn-outline"
                            style={{ minHeight: 36, fontSize: 12.5 }}
                        >
                            Keuangan
                        </Link>
                    </div>

                    <div>
                        {topMenus.length === 0 && (
                            <p
                                style={{
                                    padding: '28px 24px',
                                    color: 'var(--ola-muted)',
                                    textAlign: 'center',
                                }}
                            >
                                Belum ada data penjualan 30 hari terakhir.
                            </p>
                        )}
                        {topMenus.map((menu, index) => (
                            <div
                                key={menu.name}
                                style={{
                                    padding: '14px 24px',
                                    borderTop: '1px solid var(--ola-border)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 12,
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 12,
                                    }}
                                >
                                    <span
                                        style={{
                                            width: 28,
                                            height: 28,
                                            borderRadius: 999,
                                            background:
                                                index === 0
                                                    ? 'var(--ola-gold)'
                                                    : 'var(--ola-soft)',
                                            color: 'var(--ola-brown)',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontWeight: 700,
                                            fontSize: 13,
                                        }}
                                    >
                                        {index + 1}
                                    </span>
                                    <div>
                                        <p style={{ fontWeight: 700 }}>
                                            {menu.name}
                                        </p>
                                        <p className="ola-admin-menu-sub">
                                            {menu.qtySold} porsi terjual
                                        </p>
                                    </div>
                                </div>
                                <strong style={{ whiteSpace: 'nowrap' }}>
                                    {formatRupiah(menu.revenue)}
                                </strong>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </AdminLayout>
    );
}
