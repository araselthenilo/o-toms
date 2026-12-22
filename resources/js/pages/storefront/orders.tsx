import { Head, Link, router } from '@inertiajs/react';
import { useEffect } from 'react';
import { ActionLink } from '@/components/storefront/action-link';
import { formatRupiah } from '@/components/storefront/product-card';
import {
    StorefrontLayout,
    useStorefrontShopHref,
} from '@/layouts/storefront-layout';
import { index } from '@/routes/otoms/orders';
import '../../../css/ola-orders.css';

type Order = {
    number: string;
    status: string;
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

export default function Orders({
    active,
    customerName,
    cartCount,
    tabs,
    orders,
}: Props) {
    const shopHref = useStorefrontShopHref();
    const hasActiveOrders = active !== 'completed' && orders.data.length > 0;

    // Lightweight 10-second polling while page is visible and customer has active orders.
    useEffect(() => {
        if (!hasActiveOrders) return;

        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                router.reload({ only: ['orders', 'tabs'] });
            }
        }, 10000);

        return () => window.clearInterval(timer);
    }, [hasActiveOrders]);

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
                                {tab.label} <span>{tab.count}</span>
                            </Link>
                        ))}
                    </nav>
                    {orders.data.length ? (
                        <div className="ola-orders-list">
                            {orders.data.map((order) => (
                                <article
                                    className="ola-orders-row"
                                    key={order.number}
                                >
                                    <div className="ola-orders-photo">
                                        {order.image && (
                                            <img
                                                src={order.image}
                                                alt=""
                                                loading="lazy"
                                            />
                                        )}
                                    </div>
                                    <div className="ola-orders-copy">
                                        <p className="ola-orders-meta">
                                            <Link
                                                href={order.href}
                                                className="ola-eyebrow"
                                            >
                                                {order.number}
                                            </Link>
                                            {order.placedAt && (
                                                <time dateTime={order.placedAt}>
                                                    {orderDate.format(
                                                        new Date(
                                                            order.placedAt,
                                                        ),
                                                    )}
                                                </time>
                                            )}
                                        </p>
                                        <h2>
                                            <Link href={order.href}>
                                                {order.title}
                                            </Link>
                                        </h2>
                                        <p>
                                            {[
                                                order.size,
                                                ...order.toppings,
                                                order.otherItems
                                                    ? '+' +
                                                      order.otherItems +
                                                      ' menu lain'
                                                    : null,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                        <p className="ola-orders-total">
                                            <span>
                                                Jumlah{' '}
                                                <strong>
                                                    {order.quantity}
                                                </strong>
                                            </span>
                                            <span>
                                                Total{' '}
                                                <strong>
                                                    {formatRupiah(order.total)}
                                                </strong>
                                            </span>
                                        </p>
                                    </div>
                                    <div className="ola-orders-actions">
                                        <span>{order.status}</span>
                                        <ActionLink
                                            href={
                                                active === 'unpaid'
                                                    ? order.href
                                                    : '#kontak'
                                            }
                                        >
                                            {active === 'unpaid'
                                                ? 'Lanjut bayar'
                                                : 'Hubungi penjual'}
                                        </ActionLink>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="ola-empty-orders">
                            <p>Belum ada pesanan dengan status ini.</p>
                            <ActionLink href={shopHref} arrow="button-arrow">
                                Lihat menu
                            </ActionLink>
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
        </StorefrontLayout>
    );
}
