import { Form, Head, Link } from '@inertiajs/react';
import { LiveSyncToast } from '@/components/live-sync-toast';
import { CustomerPageHeader } from '@/components/storefront/customer-page-header';
import { useLiveSync } from '@/hooks/use-live-sync';
import { index, read, readAll } from '@/routes/otoms/notifications';
import '../../../css/ola-toast.css';
import '../../../css/ola-shop.css';
import '../../../css/ola-notifications.css';

const groups = {
    order: { label: 'Pesanan', icon: 'PS' },
    promo: { label: 'Promo user', icon: '%' },
    account: { label: 'Akun', icon: 'AK' },
} as const;

const filters = [
    { value: 'all', label: 'Semua' },
    { value: 'order', label: 'Pesanan' },
    { value: 'promo', label: 'Promo' },
    { value: 'account', label: 'Akun' },
] as const;

type Category = (typeof filters)[number]['value'];
type Activity = {
    id: number;
    category: keyof typeof groups;
    title: string;
    message: string;
    action: string;
    unread: boolean;
    timestamp: string;
    timeLabel: string;
};

type Props = {
    customerName: string;
    category: Category;
    unread: number;
    notifications: {
        data: Activity[];
        current_page: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};

export default function Notifications({
    customerName,
    category,
    unread,
    notifications,
}: Props) {
    const query = {
        category: category === 'all' ? undefined : category,
        page:
            notifications.current_page > 1
                ? notifications.current_page
                : undefined,
    };

    const liveSignature = [
        unread,
        notifications.data.length,
        notifications.data
            .map((item) => `${item.id}:${item.unread ? 1 : 0}`)
            .join('|'),
    ].join('::');
    const sync = useLiveSync({
        only: ['unread', 'notifications'],
        signature: liveSignature,
        intervalMs: 15000,
        enabled: true,
        changeMessage: {
            title: 'Notifikasi Baru Masuk',
            description: 'Ada kabar terbaru untuk pesanan atau akun Anda.',
            sound: 'order',
        },
    });

    return (
        <div className="ola-toast ola-cart ola-notifications" lang="id">
            <Head title="Notifikasi" />
            <CustomerPageHeader
                title="Notifikasi"
                label="Pusat aktivitas"
                name={customerName}
            />
            <main className="ola-cart-container ola-cart-main">
                <div className="ola-cart-intro">
                    <div>
                        <p className="ola-eyebrow">Aktivitas akunmu</p>
                        <h1 className="ola-display">
                            Kabar terbaru
                            <br />
                            untukmu.
                        </h1>
                        <p>
                            Pantau status pesanan, promo personal, dan pembaruan
                            akunmu dalam satu tempat.
                        </p>
                    </div>
                    <div
                        className="ola-cart-count ola-notifications-count"
                        aria-live="polite"
                        aria-atomic="true"
                    >
                        <strong>{String(unread).padStart(2, '0')}</strong>
                        <span>belum dibaca</span>
                    </div>
                </div>

                <section
                    className={`ola-notifications-panel${sync.justUpdated ? ' ola-sync-updated' : ''}`}
                    aria-label="Daftar notifikasi"
                >
                    <div className="ola-notifications-controls">
                        <nav
                            className="ola-notifications-filter"
                            aria-label="Filter notifikasi"
                        >
                            {filters.map(({ value, label }) => (
                                <Link
                                    key={value}
                                    href={index.url({
                                        query: {
                                            category:
                                                value === 'all'
                                                    ? undefined
                                                    : value,
                                        },
                                    })}
                                    aria-current={
                                        category === value ? 'page' : undefined
                                    }
                                    preserveScroll
                                >
                                    {label}
                                </Link>
                            ))}
                        </nav>
                        <Form
                            {...readAll.form({ query })}
                            options={{ preserveScroll: true }}
                        >
                            {({ processing }) => (
                                <button
                                    type="submit"
                                    className="ola-notifications-mark-all"
                                    disabled={!unread || processing}
                                >
                                    Tandai semua dibaca
                                </button>
                            )}
                        </Form>
                    </div>
                    {notifications.data.length ? (
                        <ul className="ola-notifications-list">
                            {notifications.data.map((item) => (
                                <li
                                    className="ola-notification"
                                    data-category={item.category}
                                    data-unread={item.unread}
                                    key={item.id}
                                >
                                    <span
                                        className="ola-notification-icon"
                                        aria-hidden="true"
                                    >
                                        {groups[item.category].icon}
                                    </span>
                                    <div className="ola-notification-content">
                                        <div className="ola-notification-meta">
                                            <span className="ola-eyebrow">
                                                {groups[item.category].label}
                                            </span>
                                            <time dateTime={item.timestamp}>
                                                {item.timeLabel}
                                            </time>
                                        </div>
                                        <h2>{item.title}</h2>
                                        <p>{item.message}</p>
                                        <Form
                                            {...read.form(item.id, { query })}
                                        >
                                            {({ processing }) => (
                                                <>
                                                    <input
                                                        type="hidden"
                                                        name="open"
                                                        value="1"
                                                    />
                                                    <button
                                                        type="submit"
                                                        className="ola-notification-link"
                                                        disabled={processing}
                                                    >
                                                        {item.action}{' '}
                                                        <span aria-hidden="true">
                                                            →
                                                        </span>
                                                    </button>
                                                </>
                                            )}
                                        </Form>
                                    </div>
                                    {item.unread && (
                                        <Form
                                            {...read.form(item.id, { query })}
                                            className="ola-notification-mark"
                                            options={{ preserveScroll: true }}
                                        >
                                            {({ processing }) => (
                                                <button
                                                    type="submit"
                                                    aria-label={
                                                        'Tandai “' +
                                                        item.title +
                                                        '” sudah dibaca'
                                                    }
                                                    disabled={processing}
                                                />
                                            )}
                                        </Form>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="ola-notifications-empty">
                            {category === 'promo'
                                ? 'Belum ada notifikasi promo.'
                                : 'Belum ada notifikasi untuk ditampilkan.'}
                        </p>
                    )}
                    {(notifications.prev_page_url ||
                        notifications.next_page_url) && (
                        <nav
                            className="ola-order-pagination"
                            aria-label="Halaman notifikasi"
                        >
                            {notifications.prev_page_url && (
                                <Link href={notifications.prev_page_url}>
                                    Sebelumnya
                                </Link>
                            )}
                            {notifications.next_page_url && (
                                <Link href={notifications.next_page_url}>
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
        </div>
    );
}
