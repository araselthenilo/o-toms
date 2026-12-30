import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    CheckCircle2,
    ChefHat,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Clock,
    Crown,
    Flame,
    Globe,
    PackageCheck,
    Search,
    Store,
    Truck,
    XCircle,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
    RevenueTrendChart,
    type TrendPoint,
} from '@/components/admin/revenue-trend-chart';
import { LiveSyncToast } from '@/components/live-sync-toast';
import { formatRupiah } from '@/components/storefront/product-card';
import { useLiveSync } from '@/hooks/use-live-sync';
import { AdminLayout } from '@/layouts/admin-layout';

type StockAlert = {
    id: number;
    menuName: string;
    size: string;
    stockQty: number;
    isOut: boolean;
};

type SizeBreakdownItem = {
    size: string;
    qty: number;
};

type TopMenu = {
    name: string;
    qtySold: number;
    revenue: number;
    image_url: string;
    share_percent: number;
    top_size: string;
    size_breakdown: SizeBreakdownItem[];
};

type TopMenusSummary = {
    total_portions: number;
    unique_menus_sold: number;
    total_revenue: number;
    size_breakdown: SizeBreakdownItem[];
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
    topMenusSummary?: TopMenusSummary;
    trend7Days: TrendPoint[];
    recentOrders: RecentOrder[];
};

const PLACEHOLDER_TOAST_SRC = '/images/placeholder-toast.svg';

const orderTime = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
});

function formatShortOrderCode(orderNumber: string): string {
    const clean = orderNumber.trim();
    if (clean.length <= 10) return `#${clean}`;
    const suffix = clean.slice(-6);
    if (clean.toUpperCase().startsWith('OT-')) {
        return `#OT-…${suffix}`;
    }
    return `#…${suffix}`;
}

function statusMeta(status: string): {
    className: string;
    icon: typeof Clock;
} {
    switch (status) {
        case 'awaiting_payment':
        case 'payment_review':
            return { className: 'is-awaiting', icon: Clock };
        case 'queued':
            return { className: 'is-queued', icon: ChefHat };
        case 'preparing':
            return { className: 'is-preparing', icon: Flame };
        case 'ready':
            return { className: 'is-ready', icon: PackageCheck };
        case 'out_for_delivery':
            return { className: 'is-delivery', icon: Truck };
        case 'completed':
            return { className: 'is-ok', icon: CheckCircle2 };
        case 'cancelled':
            return { className: 'is-out', icon: XCircle };
        default:
            return { className: 'is-queued', icon: Clock };
    }
}

function formatSizeComparison(breakdown: SizeBreakdownItem[]): string {
    if (breakdown.length === 0) {
        return 'M: 0 · L: 0';
    }

    const byUpper = new Map<string, number>();
    const extras: SizeBreakdownItem[] = [];

    for (const entry of breakdown) {
        const key = entry.size.trim().toUpperCase();
        if (key === 'M' || key === 'L') {
            byUpper.set(key, (byUpper.get(key) ?? 0) + entry.qty);
        } else {
            extras.push(entry);
        }
    }

    const parts = [
        `M: ${byUpper.get('M') ?? 0}`,
        `L: ${byUpper.get('L') ?? 0}`,
        ...extras.slice(0, 2).map((item) => `${item.size}: ${item.qty}`),
    ];

    return parts.join(' · ');
}

export default function AdminDashboard({
    kpis,
    stockAlerts,
    topMenus,
    topMenusSummary,
    trend7Days,
    recentOrders,
}: Props) {
    const [search, setSearch] = useState('');
    const [searchFocused, setSearchFocused] = useState(false);
    const [expandedCodes, setExpandedCodes] = useState<Record<number, boolean>>(
        {},
    );

    function toggleExpandOrderCode(orderId: number) {
        setExpandedCodes((prev) => ({
            ...prev,
            [orderId]: !prev[orderId],
        }));
    }
    const liveSignature = [
        recentOrders.length,
        kpis.todayRevenue,
        kpis.todayPaidOrders,
        kpis.awaitingVerification,
        kpis.kitchenActive,
        recentOrders
            .map((order) => `${order.id}:${order.orderStatus}`)
            .join('|'),
    ].join('::');
    const sync = useLiveSync({
        only: [
            'kpis',
            'stockAlerts',
            'topMenus',
            'trend7Days',
            'recentOrders',
        ],
        signature: liveSignature,
        intervalMs: 15000,
        enabled: !searchFocused,
        changeMessage: (prevSig, nextSig) => {
            const prevParts = prevSig.split('::');
            const nextParts = nextSig.split('::');
            const prevActive =
                Number(prevParts[3] ?? 0) + Number(prevParts[4] ?? 0);
            const nextActive =
                Number(nextParts[3] ?? 0) + Number(nextParts[4] ?? 0);
            const prevLatest = (prevParts[5] ?? '').split('|')[0]?.split(':')[0];
            const nextLatest = (nextParts[5] ?? '').split('|')[0]?.split(':')[0];

            if (nextLatest !== prevLatest || nextActive > prevActive) {
                return {
                    title: 'Pesanan Baru Masuk',
                    description: 'Ringkasan dashboard dan antrian diperbarui.',
                    sound: 'order',
                };
            }

            return {
                title: 'Data Dashboard Diperbarui',
                description: 'Omzet dan status pesanan terbaru telah dimuat.',
                sound: 'status',
            };
        },
    });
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
                            onFocus={() => setSearchFocused(true)}
                            onBlur={() => setSearchFocused(false)}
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

                <RevenueTrendChart
                    data={trend7Days}
                    ariaLabel="Grafik omzet 7 hari terakhir"
                />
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
                <div
                    className={`ola-admin-panel ola-dash-card${sync.justUpdated ? ' ola-sync-updated' : ''}`}
                >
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

                    <div className="ola-dash-list">
                        {recentOrders.length === 0 && (
                            <p className="ola-dash-empty">
                                Belum ada pesanan masuk.
                            </p>
                        )}
                        {recentOrders.map((order) => {
                            const statusInfo = statusMeta(order.orderStatus);
                            const StatusIcon = statusInfo.icon;
                            const isExpanded = Boolean(expandedCodes[order.id]);

                            return (
                                <article
                                    key={order.id}
                                    className="ola-dash-order-row"
                                >
                                    <div className="ola-dash-order-top">
                                        <div
                                            className={`ola-dash-order-badges${isExpanded ? ' is-expanded' : ''}`}
                                        >
                                            <button
                                                type="button"
                                                className={`ola-admin-order-code ola-admin-order-code-btn ola-dash-order-code${isExpanded ? ' is-expanded' : ''}`}
                                                aria-expanded={isExpanded}
                                                aria-label={
                                                    isExpanded
                                                        ? `Ringkas kode pesanan ${order.orderNumber}`
                                                        : `Tampilkan kode lengkap pesanan ${order.orderNumber}`
                                                }
                                                title={
                                                    isExpanded
                                                        ? 'Klik untuk ringkas kode pesanan'
                                                        : 'Klik untuk lihat kode lengkap'
                                                }
                                                onClick={() =>
                                                    toggleExpandOrderCode(
                                                        order.id,
                                                    )
                                                }
                                            >
                                                <span>
                                                    {isExpanded
                                                        ? `#${order.orderNumber}`
                                                        : formatShortOrderCode(
                                                              order.orderNumber,
                                                          )}
                                                </span>
                                                {isExpanded ? (
                                                    <ChevronLeft
                                                        size={11}
                                                        aria-hidden="true"
                                                    />
                                                ) : (
                                                    <ChevronRight
                                                        size={11}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </button>

                                            <span
                                                className={`ola-admin-meta-pill ola-dash-channel-pill ${order.salesChannel === 'on_site' ? 'is-onsite' : 'is-online'}`}
                                            >
                                                {order.salesChannel ===
                                                'on_site' ? (
                                                    <>
                                                        <Store
                                                            size={10}
                                                            aria-hidden="true"
                                                        />
                                                        <span>Kasir</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Globe
                                                            size={10}
                                                            aria-hidden="true"
                                                        />
                                                        <span>Online</span>
                                                    </>
                                                )}
                                            </span>

                                            <span
                                                className={`ola-admin-badge ola-admin-status-badge ola-dash-status-pill ${statusInfo.className}`}
                                            >
                                                <StatusIcon
                                                    size={11}
                                                    strokeWidth={2.25}
                                                    aria-hidden="true"
                                                />
                                                <span>{order.statusLabel}</span>
                                            </span>
                                        </div>

                                        <div className="ola-dash-order-right">
                                            <strong className="ola-dash-order-total">
                                                {formatRupiah(order.totalPrice)}
                                            </strong>
                                            <Link
                                                href="/admin/orders"
                                                className="ola-dash-order-chevron"
                                                title={`Lihat detail pesanan #${order.orderNumber}`}
                                                aria-label={`Lihat detail pesanan ${order.orderNumber}`}
                                            >
                                                <ChevronRight
                                                    size={15}
                                                    aria-hidden="true"
                                                />
                                            </Link>
                                        </div>
                                    </div>

                                    <p className="ola-dash-order-sub">
                                        <strong className="ola-dash-order-item">
                                            {order.itemSummary}
                                        </strong>
                                        <span
                                            className="ola-dash-sep"
                                            aria-hidden="true"
                                        >
                                            ·
                                        </span>
                                        <span>{order.customerName}</span>
                                        {order.createdAt ? (
                                            <>
                                                <span
                                                    className="ola-dash-sep"
                                                    aria-hidden="true"
                                                >
                                                    ·
                                                </span>
                                                <span className="ola-dash-order-time">
                                                    {orderTime.format(
                                                        new Date(
                                                            order.createdAt,
                                                        ),
                                                    )}
                                                </span>
                                            </>
                                        ) : null}
                                    </p>
                                </article>
                            );
                        })}
                    </div>
                </div>

                <div className="ola-admin-panel ola-dash-card">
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

                    <div className="ola-dash-list">
                        {topMenus.length === 0 && (
                            <p className="ola-dash-empty">
                                Belum ada data penjualan 30 hari terakhir.
                            </p>
                        )}
                        {topMenus.map((menu, index) => {
                            const isTop = index === 0;
                            const sharePercent = Math.max(
                                0,
                                Math.min(100, menu.share_percent ?? 0),
                            );
                            const sizeTitle =
                                menu.size_breakdown &&
                                menu.size_breakdown.length > 0
                                    ? menu.size_breakdown
                                          .map(
                                              (entry) =>
                                                  `${entry.size}: ${entry.qty} porsi`,
                                          )
                                          .join(', ')
                                    : undefined;

                            return (
                                <div
                                    key={menu.name}
                                    className="ola-dash-menu-row"
                                >
                                    <div className="ola-dash-menu-main">
                                        <div className="ola-dash-menu-left">
                                            <span
                                                className={`ola-dash-rank-badge${isTop ? ' is-top' : ''}`}
                                                aria-label={`Peringkat ${index + 1}`}
                                            >
                                                {isTop && (
                                                    <Crown
                                                        size={11}
                                                        strokeWidth={2.4}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                <span>#{index + 1}</span>
                                            </span>
                                            <img
                                                src={
                                                    menu.image_url ||
                                                    PLACEHOLDER_TOAST_SRC
                                                }
                                                alt={menu.name}
                                                className="ola-dash-menu-thumb"
                                                loading="lazy"
                                                onError={(event) => {
                                                    const img =
                                                        event.currentTarget;
                                                    if (
                                                        img.dataset
                                                            .fallbackApplied ===
                                                        '1'
                                                    ) {
                                                        return;
                                                    }
                                                    img.dataset.fallbackApplied =
                                                        '1';
                                                    img.src =
                                                        PLACEHOLDER_TOAST_SRC;
                                                }}
                                            />
                                            <div className="ola-dash-menu-info">
                                                <p className="ola-dash-menu-name">
                                                    {menu.name}
                                                </p>
                                                <p className="ola-dash-menu-meta">
                                                    <span className="ola-dash-menu-meta-strong">
                                                        {menu.qtySold} porsi
                                                    </span>
                                                    <span
                                                        className="ola-dash-sep"
                                                        aria-hidden="true"
                                                    >
                                                        ·
                                                    </span>
                                                    <span title={sizeTitle}>
                                                        Favorit:{' '}
                                                        {menu.top_size || '-'}
                                                    </span>
                                                    <span
                                                        className="ola-dash-sep"
                                                        aria-hidden="true"
                                                    >
                                                        ·
                                                    </span>
                                                    <span>
                                                        {sharePercent}% dari
                                                        omzet
                                                    </span>
                                                </p>
                                            </div>
                                        </div>
                                        <strong className="ola-dash-menu-rev">
                                            {formatRupiah(menu.revenue)}
                                        </strong>
                                    </div>

                                    <div
                                        className="ola-dash-progress-track"
                                        role="progressbar"
                                        aria-valuenow={sharePercent}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-label={`Kontribusi omzet ${menu.name}: ${sharePercent}%`}
                                    >
                                        <div
                                            className={`ola-dash-progress-fill${isTop ? ' is-top' : ''}`}
                                            style={{
                                                width: `${sharePercent > 0 ? Math.max(4, sharePercent) : 0}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        })}

                        {topMenus.length > 0 && topMenus.length < 5 && (
                            <p className="ola-dash-few-note">
                                Baru {topMenus.length} menu tercatat terjual
                                dalam 30 hari terakhir. Peringkat otomatis
                                terisi seiring pesanan lunas masuk.
                            </p>
                        )}
                    </div>

                    <footer className="ola-dash-summary-footer">
                        <p className="ola-dash-summary-eyebrow">
                            Ringkasan 30 Hari
                        </p>
                        <div className="ola-dash-summary-metrics">
                            <div className="ola-dash-summary-cell">
                                <p className="ola-dash-summary-label">
                                    Total Porsi Terjual
                                </p>
                                <p className="ola-dash-summary-value">
                                    {topMenusSummary?.total_portions ??
                                        topMenus.reduce(
                                            (sum, item) => sum + item.qtySold,
                                            0,
                                        )}{' '}
                                    porsi
                                </p>
                            </div>
                            <div className="ola-dash-summary-cell">
                                <p className="ola-dash-summary-label">
                                    Ukuran M vs L
                                </p>
                                <p className="ola-dash-summary-value">
                                    {formatSizeComparison(
                                        topMenusSummary?.size_breakdown ?? [],
                                    )}
                                </p>
                            </div>
                            <div className="ola-dash-summary-cell">
                                <p className="ola-dash-summary-label">
                                    Menu Terjual
                                </p>
                                <p className="ola-dash-summary-value">
                                    {topMenusSummary?.unique_menus_sold ??
                                        topMenus.length}{' '}
                                    menu
                                </p>
                            </div>
                        </div>
                        <div className="ola-dash-summary-links">
                            <Link
                                href="/admin/stock"
                                className="ola-dash-summary-link"
                            >
                                <span>Kelola Stok</span>
                                <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                            <Link
                                href="/admin/finance"
                                className="ola-dash-summary-link"
                            >
                                <span>Lihat Laporan Keuangan</span>
                                <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                        </div>
                    </footer>
                </div>
            </section>
            <LiveSyncToast
                notice={sync.notice}
                onDismiss={sync.dismissToast}
            />
        </AdminLayout>
    );
}
