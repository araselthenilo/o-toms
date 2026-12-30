import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Banknote,
    Bike,
    Calendar,
    CheckCircle2,
    ChefHat,
    Clock,
    Hourglass,
    PackageCheck,
    PackageOpen,
    QrCode,
    ShoppingBag,
    StickyNote,
    Utensils,
    Wallet,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { LiveSyncToast } from '@/components/live-sync-toast';
import {
    formatRupiah,
    ProductPhoto,
} from '@/components/storefront/product-card';
import { useLiveSync } from '@/hooks/use-live-sync';
import {
    StorefrontLayout,
    useStorefrontShopHref,
} from '@/layouts/storefront-layout';
import { index } from '@/routes/otoms/orders';
import '../../../css/ola-orders.css';

type Order = {
    number: string;
    status: string;
    statusKey: string;
    fulfillmentType: string | null;
    paymentMethod: string | null;
    customNote: string | null;
    href: string;
    total: number;
    placedAt: string | null;
    title: string;
    size: string | null;
    toppings: string[];
    otherItems: number;
    quantity: number;
    image: string | null;
};

type Props = {
    active: string;
    customerName: string;
    cartCount: number;
    tabs: { key: string; label: string; count: number }[];
    orders: {
        data: Order[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};

const orderDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
});

function shortOrderCode(orderNumber: string): string {
    if (orderNumber.length <= 12) {
        return `#${orderNumber}`;
    }

    const prefix = orderNumber.startsWith('OT-') ? 'OT-…' : '…';
    return `#${prefix}${orderNumber.slice(-5)}`;
}

function tabIcon(key: string): ReactNode {
    switch (key) {
        case 'unpaid':
            return <Wallet size={16} aria-hidden="true" />;
        case 'processing':
            return <ChefHat size={16} aria-hidden="true" />;
        case 'shipping':
            return <Bike size={16} aria-hidden="true" />;
        case 'completed':
            return <CheckCircle2 size={16} aria-hidden="true" />;
        case 'cancelled':
            return <XCircle size={16} aria-hidden="true" />;
        default:
            return <PackageOpen size={16} aria-hidden="true" />;
    }
}

function statusIcon(statusKey: string): ReactNode {
    switch (statusKey) {
        case 'awaiting_payment':
            return <Clock size={13} aria-hidden="true" />;
        case 'payment_review':
            return <Hourglass size={13} aria-hidden="true" />;
        case 'queued':
        case 'preparing':
            return <ChefHat size={13} aria-hidden="true" />;
        case 'ready':
            return <PackageCheck size={13} aria-hidden="true" />;
        case 'out_for_delivery':
            return <Bike size={13} aria-hidden="true" />;
        case 'completed':
            return <CheckCircle2 size={13} aria-hidden="true" />;
        case 'cancelled':
            return <XCircle size={13} aria-hidden="true" />;
        default:
            return <Clock size={13} aria-hidden="true" />;
    }
}

function fulfillmentMeta(type: string | null): {
    label: string;
    icon: ReactNode;
} {
    switch (type) {
        case 'delivery':
            return {
                label: 'Delivery',
                icon: <Bike size={12} aria-hidden="true" />,
            };
        case 'dine_in':
            return {
                label: 'Dine-In',
                icon: <Utensils size={12} aria-hidden="true" />,
            };
        default:
            return {
                label: 'Pickup',
                icon: <ShoppingBag size={12} aria-hidden="true" />,
            };
    }
}

function paymentMeta(method: string | null): {
    label: string;
    icon: ReactNode;
} {
    if (method === 'cash') {
        return {
            label: 'Tunai',
            icon: <Banknote size={12} aria-hidden="true" />,
        };
    }

    return {
        label: 'QRIS',
        icon: <QrCode size={12} aria-hidden="true" />,
    };
}

export default function Orders({
    active,
    customerName,
    cartCount,
    tabs,
    orders,
}: Props) {
    const shopHref = useStorefrontShopHref();
    const [expandedCodes, setExpandedCodes] = useState<string[]>([]);
    const hasActiveOrders = active !== 'completed' && orders.data.length > 0;
    const liveSignature = [
        orders.data.length,
        tabs.map((tab) => `${tab.key}=${tab.count}`).join(','),
        orders.data.map((order) => `${order.number}:${order.status}`).join('|'),
    ].join('::');
    const sync = useLiveSync({
        only: ['orders', 'tabs'],
        signature: liveSignature,
        intervalMs: 10000,
        enabled: hasActiveOrders,
        changeMessage: {
            title: 'Status Pesanan Diperbarui',
            description: 'Status pesanan Anda baru saja berubah.',
            sound: 'status',
        },
    });

    function toggleOrderCode(orderNumber: string) {
        setExpandedCodes((current) =>
            current.includes(orderNumber)
                ? current.filter((item) => item !== orderNumber)
                : [...current, orderNumber],
        );
    }

    return (
        <StorefrontLayout active="orders" cartCount={cartCount}>
            <Head title="Orderan Saya" />
            <main className="ola-orders">
                <section
                    className="ola-hero-border ola-orders-hero"
                    aria-labelledby="order-title"
                >
                    <div>
                        <p className="ola-eyebrow">
                            Riwayat pesanan {customerName}
                        </p>
                        <h1 id="order-title" className="ola-display">
                            Orderan Saya
                        </h1>
                        <p>
                            Pantau toast yang sedang dibuat, dikirim, dan sudah
                            sampai.
                        </p>
                    </div>
                </section>
                <section
                    className="ola-container ola-orders-main"
                    aria-label="Riwayat pesanan"
                >
                    <nav
                        className="ola-orders-filters"
                        aria-label="Status pesanan"
                    >
                        {tabs.map((tab) => (
                            <Link
                                key={tab.key}
                                href={index.url({ query: { status: tab.key } })}
                                aria-current={
                                    active === tab.key ? 'page' : undefined
                                }
                                preserveScroll
                            >
                                {tabIcon(tab.key)}
                                <span className="ola-orders-filter-label">
                                    {tab.label}
                                </span>
                                <span className="ola-orders-filter-count">
                                    {tab.count}
                                </span>
                            </Link>
                        ))}
                    </nav>
                    {orders.data.length ? (
                        <div
                            className={`ola-orders-list${sync.justUpdated ? ' ola-sync-updated' : ''}`}
                        >
                            {orders.data.map((order) => {
                                const isExpanded = expandedCodes.includes(
                                    order.number,
                                );
                                const isUnpaid =
                                    order.statusKey === 'awaiting_payment';
                                const fulfillment = fulfillmentMeta(
                                    order.fulfillmentType,
                                );
                                const payment = paymentMeta(
                                    order.paymentMethod,
                                );

                                return (
                                    <article
                                        className="ola-orders-card"
                                        key={order.number}
                                    >
                                        <header className="ola-orders-card-head">
                                            <div className="ola-orders-meta">
                                                <button
                                                    type="button"
                                                    className="ola-orders-code"
                                                    aria-expanded={isExpanded}
                                                    title={
                                                        isExpanded
                                                            ? 'Klik untuk ringkas kode pesanan'
                                                            : 'Klik untuk lihat kode lengkap'
                                                    }
                                                    onClick={() =>
                                                        toggleOrderCode(
                                                            order.number,
                                                        )
                                                    }
                                                >
                                                    {isExpanded
                                                        ? `#${order.number}`
                                                        : shortOrderCode(
                                                              order.number,
                                                          )}
                                                </button>
                                                {order.placedAt && (
                                                    <time
                                                        className="ola-orders-time"
                                                        dateTime={
                                                            order.placedAt
                                                        }
                                                    >
                                                        <Calendar
                                                            size={13}
                                                            aria-hidden="true"
                                                        />
                                                        <span>
                                                            {orderDate.format(
                                                                new Date(
                                                                    order.placedAt,
                                                                ),
                                                            )}{' '}
                                                            WITA
                                                        </span>
                                                    </time>
                                                )}
                                                <span className="ola-orders-chip">
                                                    {fulfillment.icon}
                                                    <span>
                                                        {fulfillment.label}
                                                    </span>
                                                </span>
                                                <span className="ola-orders-chip">
                                                    {payment.icon}
                                                    <span>{payment.label}</span>
                                                </span>
                                            </div>
                                            <span
                                                className="ola-orders-status"
                                                data-status={order.statusKey}
                                            >
                                                {statusIcon(order.statusKey)}
                                                <span>{order.status}</span>
                                            </span>
                                        </header>

                                        <div className="ola-orders-card-body">
                                            <div className="ola-orders-item">
                                                <div className="ola-orders-photo">
                                                    <ProductPhoto
                                                        src={order.image}
                                                        fallback="/images/placeholder-toast.svg"
                                                        alt={order.title}
                                                        loading="lazy"
                                                    />
                                                </div>
                                                <div className="ola-orders-copy">
                                                    <div className="ola-orders-title-row">
                                                        <h2>
                                                            <Link
                                                                href={
                                                                    order.href
                                                                }
                                                            >
                                                                {order.title}
                                                            </Link>
                                                        </h2>
                                                        {order.otherItems >
                                                            0 && (
                                                            <span className="ola-orders-more">
                                                                +
                                                                {
                                                                    order.otherItems
                                                                }{' '}
                                                                menu lainnya
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="ola-orders-item-meta">
                                                        {order.size && (
                                                            <span className="ola-orders-size">
                                                                {order.size}
                                                            </span>
                                                        )}
                                                        <span className="ola-orders-qty">
                                                            {order.quantity}×
                                                            porsi
                                                        </span>
                                                    </div>
                                                    {order.toppings.length >
                                                        0 && (
                                                        <p className="ola-orders-toppings">
                                                            Topping:{' '}
                                                            {order.toppings.join(
                                                                ', ',
                                                            )}
                                                        </p>
                                                    )}
                                                    {order.customNote && (
                                                        <p className="ola-orders-note">
                                                            <StickyNote
                                                                size={13}
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                {
                                                                    order.customNote
                                                                }
                                                            </span>
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="ola-orders-summary">
                                                <div className="ola-orders-price">
                                                    <span className="ola-orders-price-label">
                                                        Total Pembayaran
                                                    </span>
                                                    <strong>
                                                        {formatRupiah(
                                                            order.total,
                                                        )}
                                                    </strong>
                                                </div>
                                                <a
                                                    href={order.href}
                                                    className={`ola-button ola-orders-cta${isUnpaid ? ' ola-orders-cta--primary' : ' ola-orders-cta--secondary'}`}
                                                >
                                                    {isUnpaid && (
                                                        <QrCode
                                                            size={16}
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <span>
                                                        {isUnpaid
                                                            ? 'Lanjut Bayar'
                                                            : 'Lihat Detail'}
                                                    </span>
                                                    <ArrowRight
                                                        size={16}
                                                        aria-hidden="true"
                                                    />
                                                </a>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="ola-empty-orders">
                            <div
                                className="ola-empty-orders-icon"
                                aria-hidden="true"
                            >
                                <PackageOpen size={30} strokeWidth={1.75} />
                            </div>
                            <p>Belum ada pesanan dengan status ini.</p>
                            <Link
                                href={shopHref}
                                className="ola-empty-orders-link"
                            >
                                <span>Jelajahi menu Ola Toast</span>
                                <ArrowRight size={15} aria-hidden="true" />
                            </Link>
                        </div>
                    )}
                    {(orders.prev_page_url || orders.next_page_url) && (
                        <nav
                            aria-label="Halaman pesanan"
                            className="ola-order-pagination"
                        >
                            {orders.prev_page_url && (
                                <Link href={orders.prev_page_url}>
                                    Sebelumnya
                                </Link>
                            )}
                            {orders.next_page_url && (
                                <Link href={orders.next_page_url}>
                                    Berikutnya
                                </Link>
                            )}
                        </nav>
                    )}
                </section>
            </main>
            <LiveSyncToast
                notice={sync.notice}
                onDismiss={sync.dismissToast}
            />
        </StorefrontLayout>
    );
}
