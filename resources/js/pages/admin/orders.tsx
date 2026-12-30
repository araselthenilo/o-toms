import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Banknote,
    Bike,
    Check,
    CheckCircle2,
    ChefHat,
    ChevronLeft,
    ChevronRight,
    Clock,
    Copy,
    Flame,
    Globe,
    MessageSquareText,
    PackageCheck,
    Plus,
    QrCode,
    Receipt,
    RefreshCw,
    ShoppingBag,
    Store,
    Trash2,
    Truck,
    Utensils,
    XCircle,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
    QuantityStepper,
    RupiahInput,
} from '@/components/admin/numeric-inputs';
import { LiveSyncToast } from '@/components/live-sync-toast';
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

type OrderItemRow = {
    id: number;
    menuName: string;
    size: string;
    quantity: number;
    unitPrice: number;
    subtotalPrice: number;
    toppings: string[];
};

type OrderRow = {
    id: number;
    orderNumber: string;
    salesChannel: 'online' | 'on_site';
    fulfillmentType: 'pickup' | 'delivery' | 'dine_in';
    paymentMethod: 'cash' | 'qris' | string;
    orderStatus: string;
    statusLabel: string;
    paidAt: string | null;
    customerName: string;
    deliveryPhone: string | null;
    customNote: string | null;
    totalPrice: number;
    itemCount: number;
    summaryTitle: string;
    otherItems: number;
    items: OrderItemRow[];
    createdAt: string | null;
    canVerify: boolean;
    canReject: boolean;
};

type CatalogVariant = {
    id: number;
    size: string;
    price: number;
    stockQty: number;
    isSoldOut: boolean;
};

type CatalogMenu = {
    id: number;
    name: string;
    categoryName: string;
    variants: CatalogVariant[];
};

type CatalogTopping = {
    id: number;
    name: string;
    price: number;
};

type DraftLine = {
    key: string;
    variant_id: string;
    quantity: number;
    topping_ids: number[];
};

type Props = {
    filter: 'all' | 'unpaid' | 'kitchen' | 'processing' | 'completed';
    orders: {
        data: OrderRow[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    summary: {
        todayTotal: number;
        awaitingVerification: number;
        processingCount: number;
        completedToday: number;
    };
    catalogMenus: CatalogMenu[];
    catalogToppings: CatalogTopping[];
    initialIdempotencyKey: string;
    qrisImageUrl: string;
    lastRefreshed: string;
};

const orderDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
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

function fulfillmentMeta(type: OrderRow['fulfillmentType']): {
    label: string;
    className: string;
    icon: typeof ShoppingBag;
} {
    if (type === 'dine_in') {
        return {
            label: 'Dine-in',
            className: 'is-dine-in',
            icon: Utensils,
        };
    }
    if (type === 'delivery') {
        return {
            label: 'Delivery',
            className: 'is-delivery',
            icon: Bike,
        };
    }
    return {
        label: 'Pickup',
        className: 'is-pickup',
        icon: ShoppingBag,
    };
}

function paymentMeta(method: OrderRow['paymentMethod']): {
    label: string;
    className: string;
    icon: typeof QrCode;
} {
    if (method === 'cash') {
        return {
            label: 'Tunai',
            className: 'is-cash',
            icon: Banknote,
        };
    }
    if (method === 'qris') {
        return {
            label: 'QRIS',
            className: 'is-qris',
            icon: QrCode,
        };
    }
    return {
        label: method.toUpperCase(),
        className: 'is-neutral',
        icon: Receipt,
    };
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

function generateUuid(fallback: string): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return fallback;
}

export default function AdminOrders({
    filter,
    orders,
    summary,
    catalogMenus,
    catalogToppings,
    initialIdempotencyKey,
    qrisImageUrl,
    lastRefreshed,
}: Props) {
    const allVariants = catalogMenus.flatMap((menu) =>
        menu.variants.map((variant) => ({
            ...variant,
            menuName: menu.name,
            label: `${menu.name} — ${variant.size} (${formatRupiah(variant.price)}, stok ${variant.stockQty})`,
        })),
    );
    const firstAvailableVariant = allVariants.find((v) => !v.isSoldOut);

    const [createOpen, setCreateOpen] = useState(false);
    const [qrisFailed, setQrisFailed] = useState(false);
    const [verifyTarget, setVerifyTarget] = useState<OrderRow | null>(null);
    const [rejectTarget, setRejectTarget] = useState<OrderRow | null>(null);
    const [cancelTarget, setCancelTarget] = useState<OrderRow | null>(null);
    const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [copiedOrderId, setCopiedOrderId] = useState<number | null>(null);
    const [expandedCodes, setExpandedCodes] = useState<Record<number, boolean>>(
        {},
    );
    const copyTimerRef = useRef<number | null>(null);

    function toggleExpandOrderCode(orderId: number) {
        setExpandedCodes((prev) => ({
            ...prev,
            [orderId]: !prev[orderId],
        }));
    }

    useEffect(() => {
        return () => {
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    function copyOrderNumber(order: OrderRow) {
        const text = order.orderNumber;

        const markCopied = () => {
            setCopiedOrderId(order.id);
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = window.setTimeout(() => {
                setCopiedOrderId((current) =>
                    current === order.id ? null : current,
                );
            }, 1800);
        };

        if (
            typeof navigator !== 'undefined' &&
            navigator.clipboard &&
            typeof navigator.clipboard.writeText === 'function'
        ) {
            navigator.clipboard
                .writeText(text)
                .then(markCopied)
                .catch(() => {
                    fallbackCopy(text, markCopied);
                });
            return;
        }

        fallbackCopy(text, markCopied);
    }

    function fallbackCopy(text: string, onSuccess: () => void) {
        try {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            onSuccess();
        } catch {
            // Clipboard unavailable; full code remains accessible via title tooltip.
        }
    }

    const anyModalOpen =
        createOpen ||
        verifyTarget !== null ||
        rejectTarget !== null ||
        cancelTarget !== null;

    function refreshOrders() {
        if (refreshing) return;
        sync.markLocalMutation();
        setRefreshing(true);
        router.reload({
            only: ['orders', 'summary', 'lastRefreshed'],
            onFinish: () => setRefreshing(false),
        });
    }

    const createForm = useForm<{
        idempotency_key: string;
        fulfillment_type: 'dine_in' | 'pickup';
        payment_method: 'cash' | 'qris';
        mark_as_paid: boolean;
        customer_name: string;
        delivery_phone: string;
        custom_note: string;
        items: { variant_id: number; quantity: number; topping_ids: number[] }[];
    }>({
        idempotency_key: initialIdempotencyKey,
        fulfillment_type: 'dine_in',
        payment_method: 'cash',
        mark_as_paid: true,
        customer_name: '',
        delivery_phone: '',
        custom_note: '',
        items: [],
    });

    const [draftLines, setDraftLines] = useState<DraftLine[]>([]);

    const verifyForm = useForm({
        received_amount: '',
    });

    const rejectForm = useForm({
        reason: '',
    });

    const cancelForm = useForm({
        note: '',
    });

    const isBusy =
        anyModalOpen ||
        busyOrderId !== null ||
        createForm.processing ||
        verifyForm.processing ||
        rejectForm.processing ||
        cancelForm.processing;

    const liveSignature = [
        orders.data.length,
        summary.todayTotal,
        summary.awaitingVerification,
        summary.processingCount,
        summary.completedToday,
        orders.data
            .map(
                (order) =>
                    `${order.id}:${order.orderStatus}:${order.paidAt ?? ''}`,
            )
            .join('|'),
    ].join('::');

    const sync = useLiveSync({
        only: ['orders', 'summary', 'lastRefreshed'],
        signature: liveSignature,
        intervalMs: 10000,
        enabled: !isBusy,
        changeMessage: (prevSig, nextSig) => {
            const prevParts = prevSig.split('::');
            const nextParts = nextSig.split('::');
            const prevCount = Number(prevParts[0] ?? 0);
            const nextCount = Number(nextParts[0] ?? 0);
            const prevTotal = Number(prevParts[1] ?? 0);
            const nextTotal = Number(nextParts[1] ?? 0);

            if (nextTotal > prevTotal || nextCount > prevCount) {
                return {
                    title: 'Pesanan Baru Masuk',
                    description:
                        'Daftar pesanan dan ringkasan telah diperbarui.',
                    sound: 'order',
                };
            }

            return {
                title: 'Status Pesanan Diperbarui',
                description: 'Perubahan status atau pembayaran telah dimuat.',
                sound: 'status',
            };
        },
    });

    function runStatusTransition(order: OrderRow, toStatus: string) {
        if (busyOrderId !== null) return;
        sync.markLocalMutation();
        setBusyOrderId(order.id);
        router.patch(
            `/admin/orders/${order.orderNumber}/status`,
            { to_status: toStatus },
            {
                preserveScroll: true,
                onFinish: () => setBusyOrderId(null),
            },
        );
    }

    function openCancelModal(order: OrderRow) {
        cancelForm.clearErrors();
        cancelForm.setData({ note: '' });
        setCancelTarget(order);
    }

    function submitCancel(event: FormEvent) {
        event.preventDefault();
        if (!cancelTarget || cancelForm.processing) return;
        sync.markLocalMutation();
        cancelForm.transform((data) => ({
            to_status: 'cancelled',
            note: data.note,
        }));
        cancelForm.patch(`/admin/orders/${cancelTarget.orderNumber}/status`, {
            preserveScroll: true,
            onSuccess: () => setCancelTarget(null),
        });
    }

    function openCreateModal() {
        createForm.clearErrors();
        createForm.setData({
            idempotency_key: generateUuid(initialIdempotencyKey),
            fulfillment_type: 'dine_in',
            payment_method: 'cash',
            mark_as_paid: true,
            customer_name: '',
            delivery_phone: '',
            custom_note: '',
            items: [],
        });
        setDraftLines(
            firstAvailableVariant
                ? [
                      {
                          key: generateUuid('line-1'),
                          variant_id: String(firstAvailableVariant.id),
                          quantity: 1,
                          topping_ids: [],
                      },
                  ]
                : [],
        );
        setCreateOpen(true);
    }

    function addDraftLine() {
        if (!firstAvailableVariant) return;
        setDraftLines((lines) => [
            ...lines,
            {
                key: generateUuid(`line-${lines.length + 1}`),
                variant_id: String(firstAvailableVariant.id),
                quantity: 1,
                topping_ids: [],
            },
        ]);
    }

    function updateDraftLine(key: string, patch: Partial<DraftLine>) {
        setDraftLines((lines) =>
            lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
        );
    }

    function toggleDraftTopping(key: string, toppingId: number) {
        setDraftLines((lines) =>
            lines.map((line) => {
                if (line.key !== key) return line;
                const exists = line.topping_ids.includes(toppingId);
                return {
                    ...line,
                    topping_ids: exists
                        ? line.topping_ids.filter((id) => id !== toppingId)
                        : [...line.topping_ids, toppingId],
                };
            }),
        );
    }

    function removeDraftLine(key: string) {
        setDraftLines((lines) => lines.filter((line) => line.key !== key));
    }

    const estimatedTotal = draftLines.reduce((sum, line) => {
        const variant = allVariants.find((v) => String(v.id) === line.variant_id);
        if (!variant) return sum;
        const toppingsPrice = line.topping_ids.reduce((tSum, id) => {
            const topping = catalogToppings.find((t) => t.id === id);
            return tSum + (topping?.price ?? 0);
        }, 0);
        return sum + line.quantity * (variant.price + toppingsPrice);
    }, 0);

    function submitCreateOrder(event: FormEvent) {
        event.preventDefault();
        if (createForm.processing || draftLines.length === 0) return;
        sync.markLocalMutation();

        createForm.transform((data) => ({
            ...data,
            items: draftLines.map((line) => ({
                variant_id: Number(line.variant_id),
                quantity: line.quantity,
                topping_ids: line.topping_ids,
            })),
        }));

        createForm.post('/admin/orders', {
            preserveScroll: true,
            onSuccess: () => setCreateOpen(false),
        });
    }

    function openVerifyModal(order: OrderRow) {
        verifyForm.clearErrors();
        verifyForm.setData({ received_amount: String(order.totalPrice) });
        setVerifyTarget(order);
    }

    function submitVerify(event: FormEvent) {
        event.preventDefault();
        if (!verifyTarget || verifyForm.processing) return;
        sync.markLocalMutation();

        verifyForm.post(
            `/admin/orders/${verifyTarget.orderNumber}/verify-payment`,
            {
                preserveScroll: true,
                onSuccess: () => setVerifyTarget(null),
            },
        );
    }

    function openRejectModal(order: OrderRow) {
        rejectForm.clearErrors();
        rejectForm.setData({ reason: '' });
        setRejectTarget(order);
    }

    function submitReject(event: FormEvent) {
        event.preventDefault();
        if (!rejectTarget || rejectForm.processing) return;
        sync.markLocalMutation();

        rejectForm.post(
            `/admin/orders/${rejectTarget.orderNumber}/reject-payment`,
            {
                preserveScroll: true,
                onSuccess: () => setRejectTarget(null),
            },
        );
    }

    const tabs: { key: Props['filter']; label: string }[] = [
        { key: 'all', label: 'Semua' },
        { key: 'unpaid', label: 'Menunggu Bayar' },
        { key: 'kitchen', label: 'Antrian Dapur' },
        { key: 'processing', label: 'Diproses' },
        { key: 'completed', label: 'Selesai' },
    ];

    const refreshedLabel = orderDate.format(new Date(lastRefreshed));

    return (
        <AdminLayout active="orders" title="Manajemen Pesanan">
            <Head title="Manajemen Pesanan — Admin Ola Toast" />

            {/* Hero PageHeader matching Figma 121:697 */}
            <section className="ola-admin-hero" aria-labelledby="orders-title">
                <div>
                    <p className="ola-admin-eyebrow">Operasional</p>
                    <h1 id="orders-title" className="ola-admin-title">
                        Manajemen Pesanan
                    </h1>
                    <p className="ola-admin-subtitle">
                        Input pesanan kasir on-site dan verifikasi pembayaran
                        QRIS maupun tunai dalam satu tempat.
                    </p>
                </div>

                <div className="ola-admin-hero-actions">
                    <button
                        type="button"
                        className="ola-admin-btn-outline"
                        disabled={refreshing}
                        onClick={refreshOrders}
                    >
                        <RefreshCw size={16} />
                        <span>{refreshing ? 'Menyegarkan...' : 'Segarkan'}</span>
                    </button>
                    <button
                        type="button"
                        className="ola-admin-btn-primary"
                        onClick={openCreateModal}
                    >
                        <Plus size={18} />
                        <span>Tambah Pesanan</span>
                    </button>
                </div>
            </section>

            {/* 2x2 KPI Summary Cards matching Figma 121:716 */}
            <section
                className="ola-admin-kpis-2x2"
                aria-label="Ringkasan pesanan"
            >
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Semua Pesanan</p>
                    <p className="ola-admin-kpi-value">{summary.todayTotal}</p>
                    <p className="ola-admin-kpi-meta">Hari ini</p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Menunggu Bayar</p>
                    <p className="ola-admin-kpi-value">
                        {summary.awaitingVerification}
                    </p>
                    <p className="ola-admin-kpi-meta">Perlu verifikasi kasir</p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Diproses</p>
                    <p className="ola-admin-kpi-value">
                        {summary.processingCount}
                    </p>
                    <p className="ola-admin-kpi-meta">
                        Antrian dapur &amp; pengantaran
                    </p>
                </article>
                <article className="ola-admin-kpi-card">
                    <p className="ola-admin-kpi-label">Selesai</p>
                    <p className="ola-admin-kpi-value">
                        {summary.completedToday}
                    </p>
                    <p className="ola-admin-kpi-meta">Hari ini</p>
                </article>
            </section>

            {/* Daftar Pesanan Panel matching Figma 121:756 */}
            <section
                className={`ola-admin-panel${sync.justUpdated ? ' ola-sync-updated' : ''}`}
            >
                <div className="ola-admin-panel-header">
                    <div>
                        <h2 className="ola-admin-panel-title">
                            Daftar Pesanan
                        </h2>
                        <p className="ola-admin-panel-meta">
                            {filter === 'kitchen'
                                ? 'Urutan FIFO (paling lama di atas).'
                                : 'Pesanan kasir on-site dan pesanan online pelanggan.'}{' '}
                            Terakhir diperbarui {refreshedLabel}.
                        </p>
                    </div>

                    <div className="ola-admin-tabs" role="tablist">
                        {tabs.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                role="tab"
                                aria-selected={filter === item.key}
                                className={`ola-admin-tab${filter === item.key ? ' is-active' : ''}`}
                                onClick={() =>
                                    router.get(
                                        '/admin/orders',
                                        item.key === 'all'
                                            ? {}
                                            : { filter: item.key },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    {orders.data.length === 0 && (
                        <p
                            style={{
                                padding: '44px 26px',
                                textAlign: 'center',
                                color: 'var(--ola-muted)',
                            }}
                        >
                            Belum ada pesanan pada filter ini.
                        </p>
                    )}

                    {orders.data.map((order) => {
                        const statusInfo = statusMeta(order.orderStatus);
                        const StatusIcon = statusInfo.icon;
                        const paymentInfo = paymentMeta(order.paymentMethod);
                        const PaymentIcon = paymentInfo.icon;
                        const fulfillmentInfo = fulfillmentMeta(
                            order.fulfillmentType,
                        );
                        const FulfillmentIcon = fulfillmentInfo.icon;
                        const isCopied = copiedOrderId === order.id;
                        const isExpanded = Boolean(expandedCodes[order.id]);

                        return (
                            <article
                                key={order.id}
                                className="ola-admin-order-row"
                            >
                                <div className="ola-admin-order-top">
                                    <div className="ola-admin-order-head-left">
                                        <div className="ola-admin-order-id-row">
                                            <button
                                                type="button"
                                                className={`ola-admin-order-code ola-admin-order-code-btn${isExpanded ? ' is-expanded' : ''}`}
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
                                                        size={12}
                                                        aria-hidden="true"
                                                    />
                                                ) : (
                                                    <ChevronRight
                                                        size={12}
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                className={`ola-admin-copy-btn${isCopied ? ' is-copied' : ''}`}
                                                onClick={() =>
                                                    copyOrderNumber(order)
                                                }
                                                title={
                                                    isCopied
                                                        ? 'Kode pesanan disalin!'
                                                        : `Salin kode lengkap: #${order.orderNumber}`
                                                }
                                                aria-label={
                                                    isCopied
                                                        ? 'Kode pesanan disalin'
                                                        : `Salin kode pesanan ${order.orderNumber}`
                                                }
                                            >
                                                {isCopied ? (
                                                    <Check size={13} />
                                                ) : (
                                                    <Copy size={13} />
                                                )}
                                            </button>
                                            <span
                                                className={`ola-admin-badge ola-admin-status-badge ${statusInfo.className}`}
                                            >
                                                <StatusIcon
                                                    size={13}
                                                    strokeWidth={2.25}
                                                />
                                                <span>{order.statusLabel}</span>
                                            </span>
                                        </div>

                                        <div className="ola-admin-order-meta">
                                            <span
                                                className={`ola-admin-meta-pill ${order.salesChannel === 'on_site' ? 'is-onsite' : 'is-online'}`}
                                            >
                                                {order.salesChannel ===
                                                'on_site' ? (
                                                    <>
                                                        <Store size={11} />
                                                        <span>On-site</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Globe size={11} />
                                                        <span>Online</span>
                                                    </>
                                                )}
                                            </span>
                                            <span
                                                className={`ola-admin-meta-pill ${paymentInfo.className}`}
                                            >
                                                <PaymentIcon size={11} />
                                                <span>{paymentInfo.label}</span>
                                            </span>
                                            <span
                                                className={`ola-admin-meta-pill ${fulfillmentInfo.className}`}
                                            >
                                                <FulfillmentIcon size={11} />
                                                <span>
                                                    {fulfillmentInfo.label}
                                                </span>
                                            </span>

                                            <span
                                                className="ola-admin-order-meta-sep"
                                                aria-hidden="true"
                                            >
                                                ·
                                            </span>

                                            <p className="ola-admin-order-customer">
                                                <strong>
                                                    {order.customerName}
                                                </strong>
                                                {order.deliveryPhone
                                                    ? ` · ${order.deliveryPhone}`
                                                    : ''}
                                                {order.createdAt
                                                    ? ` · ${orderDate.format(new Date(order.createdAt))}`
                                                    : ''}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="ola-admin-order-head-right">
                                        <strong className="ola-admin-order-total">
                                            {formatRupiah(order.totalPrice)}
                                        </strong>

                                        <div className="ola-admin-row-actions ola-admin-order-actions">
                                            {order.orderStatus !==
                                                'cancelled' && (
                                                <a
                                                    href={`/admin/orders/${order.orderNumber}/receipt`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="ola-admin-btn-ghost ola-admin-order-receipt-btn"
                                                    title={`Lihat / cetak struk #${order.orderNumber}`}
                                                    aria-label={`Lihat / cetak struk pesanan ${order.orderNumber}`}
                                                >
                                                    <Receipt size={14} />
                                                    <span>Struk</span>
                                                </a>
                                            )}
                                            {order.canReject && (
                                                <button
                                                    type="button"
                                                    className="ola-admin-btn-ghost-danger ola-admin-order-cancel-btn"
                                                    onClick={() =>
                                                        openRejectModal(order)
                                                    }
                                                >
                                                    <XCircle size={14} />
                                                    <span>Tolak</span>
                                                </button>
                                            )}
                                            {order.canVerify &&
                                                order.orderStatus ===
                                                    'awaiting_payment' && (
                                                    <button
                                                        type="button"
                                                        className="ola-admin-btn-primary ola-admin-order-action-btn"
                                                        onClick={() =>
                                                            openVerifyModal(
                                                                order,
                                                            )
                                                        }
                                                    >
                                                        <CheckCircle2
                                                            size={14}
                                                        />
                                                        <span>
                                                            Verifikasi Bayar
                                                        </span>
                                                    </button>
                                                )}

                                            {order.orderStatus === 'queued' && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="ola-admin-btn-ghost-danger ola-admin-order-cancel-btn"
                                                        disabled={
                                                            busyOrderId ===
                                                            order.id
                                                        }
                                                        onClick={() =>
                                                            openCancelModal(
                                                                order,
                                                            )
                                                        }
                                                    >
                                                        <XCircle size={14} />
                                                        <span>Batalkan</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="ola-admin-btn-primary ola-admin-order-action-btn"
                                                        disabled={
                                                            busyOrderId ===
                                                            order.id
                                                        }
                                                        onClick={() =>
                                                            runStatusTransition(
                                                                order,
                                                                'preparing',
                                                            )
                                                        }
                                                    >
                                                        <ChefHat size={14} />
                                                        <span>
                                                            {busyOrderId ===
                                                            order.id
                                                                ? 'Memproses...'
                                                                : 'Mulai Buat'}
                                                        </span>
                                                    </button>
                                                </>
                                            )}

                                            {order.orderStatus ===
                                                'preparing' && (
                                                <button
                                                    type="button"
                                                    className="ola-admin-btn-primary ola-admin-order-action-btn"
                                                    disabled={
                                                        busyOrderId === order.id
                                                    }
                                                    onClick={() =>
                                                        runStatusTransition(
                                                            order,
                                                            'ready',
                                                        )
                                                    }
                                                >
                                                    <PackageCheck size={14} />
                                                    <span>
                                                        {busyOrderId ===
                                                        order.id
                                                            ? 'Memproses...'
                                                            : 'Tandai Siap'}
                                                    </span>
                                                </button>
                                            )}

                                            {order.orderStatus === 'ready' && (
                                                <button
                                                    type="button"
                                                    className="ola-admin-btn-primary ola-admin-order-action-btn"
                                                    disabled={
                                                        busyOrderId === order.id
                                                    }
                                                    onClick={() =>
                                                        runStatusTransition(
                                                            order,
                                                            order.fulfillmentType ===
                                                                'delivery'
                                                                ? 'out_for_delivery'
                                                                : 'completed',
                                                        )
                                                    }
                                                >
                                                    {order.fulfillmentType ===
                                                    'delivery' ? (
                                                        <Truck size={14} />
                                                    ) : (
                                                        <CheckCircle2
                                                            size={14}
                                                        />
                                                    )}
                                                    <span>
                                                        {busyOrderId ===
                                                        order.id
                                                            ? 'Memproses...'
                                                            : order.fulfillmentType ===
                                                                'delivery'
                                                              ? 'Kirim Pesanan'
                                                              : 'Selesaikan'}
                                                    </span>
                                                </button>
                                            )}

                                            {order.orderStatus ===
                                                'out_for_delivery' && (
                                                <button
                                                    type="button"
                                                    className="ola-admin-btn-primary ola-admin-order-action-btn"
                                                    disabled={
                                                        busyOrderId === order.id
                                                    }
                                                    onClick={() =>
                                                        runStatusTransition(
                                                            order,
                                                            'completed',
                                                        )
                                                    }
                                                >
                                                    <CheckCircle2 size={14} />
                                                    <span>
                                                        {busyOrderId ===
                                                        order.id
                                                            ? 'Memproses...'
                                                            : 'Selesaikan'}
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="ola-admin-order-items">
                                    {order.items.map((item) => (
                                        <div
                                            key={item.id}
                                            className="ola-admin-order-item-line"
                                        >
                                            <div className="ola-admin-order-item-main">
                                                <div className="ola-admin-order-item-primary">
                                                    <strong className="ola-admin-order-item-qty">
                                                        {item.quantity}×
                                                    </strong>
                                                    <strong className="ola-admin-order-item-name">
                                                        {item.menuName}
                                                    </strong>
                                                    <span className="ola-admin-size-pill">
                                                        {item.size}
                                                    </span>
                                                </div>

                                                {item.toppings.length > 0 && (
                                                    <div className="ola-admin-order-item-toppings">
                                                        <span className="ola-admin-order-topping-prefix">
                                                            +
                                                        </span>
                                                        {item.toppings.map(
                                                            (topping, idx) => (
                                                                <span
                                                                    key={`${item.id}-${topping}-${idx}`}
                                                                    className="ola-admin-order-topping-tag"
                                                                >
                                                                    {topping}
                                                                </span>
                                                            ),
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <span className="ola-admin-order-item-price">
                                                {formatRupiah(
                                                    item.subtotalPrice,
                                                )}
                                            </span>
                                        </div>
                                    ))}
                                    {order.customNote && (
                                        <div className="ola-admin-order-note">
                                            <MessageSquareText
                                                size={14}
                                                className="ola-admin-order-note-icon"
                                            />
                                            <p className="ola-admin-order-note-text">
                                                <strong>Catatan:</strong>{' '}
                                                {order.customNote}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>

                {(orders.prev_page_url || orders.next_page_url) && (
                    <div
                        style={{
                            padding: '16px 26px',
                            borderTop: '1.5px solid var(--ola-border)',
                            display: 'flex',
                            justifyContent: 'space-between',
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
                        {orders.next_page_url && (
                            <Link
                                href={orders.next_page_url}
                                className="ola-admin-btn-outline"
                            >
                                Berikutnya
                            </Link>
                        )}
                    </div>
                )}
            </section>

            {/* Cashier On-Site Order Modal */}
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent
                    className="ola-admin-dialog"
                    style={{ maxWidth: 640 }}
                >
                    <DialogHeader>
                        <DialogTitle>Tambah Pesanan Kasir (On-Site)</DialogTitle>
                        <DialogDescription>
                            Harga dihitung ulang otomatis dari database saat
                            disimpan.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={submitCreateOrder}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-form-grid-2">
                            <div className="ola-admin-field">
                                <label htmlFor="os-fulfillment">
                                    Tipe Layanan
                                </label>
                                <OlaSelect
                                    id="os-fulfillment"
                                    value={createForm.data.fulfillment_type}
                                    onValueChange={(value) =>
                                        createForm.setData(
                                            'fulfillment_type',
                                            value as 'dine_in' | 'pickup',
                                        )
                                    }
                                    options={[
                                        { value: 'dine_in', label: 'Dine-in' },
                                        { value: 'pickup', label: 'Pickup' },
                                    ]}
                                />
                            </div>
                            <div className="ola-admin-field">
                                <label htmlFor="os-payment">
                                    Metode Pembayaran
                                </label>
                                <OlaSelect
                                    id="os-payment"
                                    value={createForm.data.payment_method}
                                    onValueChange={(value) => {
                                        setQrisFailed(false);
                                        createForm.setData(
                                            'payment_method',
                                            value as 'cash' | 'qris',
                                        );
                                    }}
                                    options={[
                                        {
                                            value: 'cash',
                                            label: 'Tunai (Cash)',
                                        },
                                        {
                                            value: 'qris',
                                            label: 'QRIS Statis',
                                        },
                                    ]}
                                />
                            </div>
                        </div>

                        {createForm.data.payment_method === 'qris' && (
                            <div
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    border: '1.5px solid var(--ola-border)',
                                    background: 'var(--ola-cream)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 8,
                                    textAlign: 'center',
                                }}
                            >
                                <p
                                    style={{
                                        fontSize: 12.5,
                                        fontWeight: 700,
                                        color: 'var(--ola-brown)',
                                    }}
                                >
                                    Tunjukkan kode QRIS ini kepada pelanggan
                                </p>
                                <div className="inline-flex items-center justify-center rounded-xl bg-white p-3">
                                    {!qrisFailed && qrisImageUrl ? (
                                        <img
                                            src={qrisImageUrl}
                                            alt="Kode pembayaran QRIS Ola Toast"
                                            className="block h-auto w-full max-w-[210px] object-contain"
                                            onError={() => setQrisFailed(true)}
                                        />
                                    ) : (
                                        <p
                                            style={{
                                                fontSize: 12.5,
                                                color: 'var(--ola-red)',
                                                fontWeight: 600,
                                                margin: 0,
                                            }}
                                        >
                                            Kode QRIS tidak ditemukan di{' '}
                                            {qrisImageUrl || '/images/qris/ola-toast-qris.png'}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="ola-admin-form-grid-2">
                            <div className="ola-admin-field">
                                <label htmlFor="os-customer">
                                    Nama Pelanggan (opsional)
                                </label>
                                <input
                                    id="os-customer"
                                    type="text"
                                    className="ola-admin-input"
                                    placeholder="Walk-in"
                                    value={createForm.data.customer_name}
                                    onChange={(e) =>
                                        createForm.setData(
                                            'customer_name',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="ola-admin-field">
                                <label htmlFor="os-phone">
                                    No. HP (opsional)
                                </label>
                                <input
                                    id="os-phone"
                                    type="tel"
                                    inputMode="tel"
                                    autoComplete="tel"
                                    className="ola-admin-input"
                                    placeholder="08..."
                                    value={createForm.data.delivery_phone}
                                    onChange={(e) =>
                                        createForm.setData(
                                            'delivery_phone',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}
                            >
                                <strong style={{ fontSize: 13.5 }}>
                                    Item Pesanan
                                </strong>
                                <button
                                    type="button"
                                    className="ola-admin-btn-outline"
                                    style={{
                                        minHeight: 32,
                                        padding: '0 12px',
                                        fontSize: 12.5,
                                    }}
                                    disabled={!firstAvailableVariant}
                                    onClick={addDraftLine}
                                >
                                    <Plus size={14} />
                                    <span>Tambah Item</span>
                                </button>
                            </div>

                            {draftLines.map((line) => (
                                <div
                                    key={line.key}
                                    className="ola-admin-builder-item"
                                >
                                    <div className="ola-admin-builder-row">
                                        <OlaSelect
                                            ariaLabel="Pilih menu dan varian"
                                            value={line.variant_id}
                                            onValueChange={(value) =>
                                                updateDraftLine(line.key, {
                                                    variant_id: value,
                                                })
                                            }
                                            placeholder="Pilih menu"
                                            options={allVariants.map(
                                                (variant) => ({
                                                    value: String(variant.id),
                                                    label: `${variant.label}${variant.isSoldOut ? ' — HABIS' : ''}`,
                                                    disabled: variant.isSoldOut,
                                                }),
                                            )}
                                        />
                                        <QuantityStepper
                                            compact
                                            min={1}
                                            max={99}
                                            value={line.quantity}
                                            onChange={(nextValue) =>
                                                updateDraftLine(line.key, {
                                                    quantity: nextValue,
                                                })
                                            }
                                            ariaLabel="Kuantitas item"
                                            decrementLabel="Kurangi kuantitas item"
                                            incrementLabel="Tambah kuantitas item"
                                        />
                                        <button
                                            type="button"
                                            className="ola-admin-btn-ghost-danger"
                                            aria-label="Hapus item"
                                            onClick={() =>
                                                removeDraftLine(line.key)
                                            }
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>

                                    {catalogToppings.length > 0 && (
                                        <div className="ola-admin-topping-chips">
                                            {catalogToppings.map((topping) => {
                                                const active =
                                                    line.topping_ids.includes(
                                                        topping.id,
                                                    );
                                                return (
                                                    <button
                                                        key={topping.id}
                                                        type="button"
                                                        className={`ola-admin-chip${active ? ' is-selected' : ''}`}
                                                        onClick={() =>
                                                            toggleDraftTopping(
                                                                line.key,
                                                                topping.id,
                                                            )
                                                        }
                                                    >
                                                        {topping.name} (+
                                                        {formatRupiah(
                                                            topping.price,
                                                        )}
                                                        )
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            ))}

                            {createForm.errors.items && (
                                <p className="ola-admin-error">
                                    {createForm.errors.items}
                                </p>
                            )}
                        </div>

                        <div className="ola-admin-field">
                            <label htmlFor="os-note">
                                Catatan Khusus / Gaya Baru (opsional)
                            </label>
                            <textarea
                                id="os-note"
                                rows={2}
                                className="ola-admin-input"
                                placeholder="Contoh: topping setengah cokelat setengah keju, tanpa susu kental"
                                value={createForm.data.custom_note}
                                onChange={(e) =>
                                    createForm.setData(
                                        'custom_note',
                                        e.target.value,
                                    )
                                }
                            />
                        </div>

                        <label
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                fontSize: 13.5,
                                fontWeight: 600,
                            }}
                        >
                            <input
                                type="checkbox"
                                checked={createForm.data.mark_as_paid}
                                onChange={(e) =>
                                    createForm.setData(
                                        'mark_as_paid',
                                        e.target.checked,
                                    )
                                }
                            />
                            Sudah dibayar di kasir (langsung kurangi stok &amp;
                            masuk antrian dapur)
                        </label>

                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingTop: 12,
                                borderTop: '1.5px solid var(--ola-border)',
                            }}
                        >
                            <div>
                                <p
                                    style={{
                                        fontSize: 12,
                                        color: 'var(--ola-muted)',
                                    }}
                                >
                                    Estimasi Total
                                </p>
                                <strong
                                    style={{
                                        fontFamily: 'var(--ola-display-font)',
                                        fontSize: 28,
                                    }}
                                >
                                    {formatRupiah(estimatedTotal)}
                                </strong>
                            </div>
                            <button
                                type="submit"
                                className="ola-admin-btn-primary"
                                disabled={
                                    createForm.processing ||
                                    draftLines.length === 0
                                }
                            >
                                {createForm.processing
                                    ? 'Menyimpan...'
                                    : 'Buat Pesanan'}
                            </button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Verify Payment Modal */}
            <Dialog
                open={verifyTarget !== null}
                onOpenChange={(open) => !open && setVerifyTarget(null)}
            >
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>Verifikasi Pembayaran</DialogTitle>
                        <DialogDescription>
                            Pesanan #{verifyTarget?.orderNumber} (
                            {verifyTarget?.paymentMethod === 'cash'
                                ? 'Tunai'
                                : 'QRIS'}
                            ). Pastikan nominal yang diterima sesuai total
                            pesanan.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitVerify}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-field">
                            <label htmlFor="verify-amount">
                                Nominal Diterima (Rp)
                            </label>
                            <RupiahInput
                                id="verify-amount"
                                value={verifyForm.data.received_amount}
                                onChange={(nextValue) =>
                                    verifyForm.setData(
                                        'received_amount',
                                        nextValue,
                                    )
                                }
                                required
                            />
                            {verifyForm.errors.received_amount && (
                                <p className="ola-admin-error">
                                    {verifyForm.errors.received_amount}
                                </p>
                            )}
                            {(verifyForm.errors as Record<string, string>)
                                .payment && (
                                <p className="ola-admin-error">
                                    {
                                        (
                                            verifyForm.errors as Record<
                                                string,
                                                string
                                            >
                                        ).payment
                                    }
                                </p>
                            )}
                        </div>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            disabled={verifyForm.processing}
                        >
                            {verifyForm.processing
                                ? 'Memverifikasi...'
                                : 'Konfirmasi Lunas'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Reject Payment Modal */}
            <Dialog
                open={rejectTarget !== null}
                onOpenChange={(open) => !open && setRejectTarget(null)}
            >
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>Tolak / Batalkan Pesanan</DialogTitle>
                        <DialogDescription>
                            Pesanan #{rejectTarget?.orderNumber} akan diubah ke
                            status dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitReject}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-field">
                            <label htmlFor="reject-reason">
                                Alasan (opsional)
                            </label>
                            <input
                                id="reject-reason"
                                type="text"
                                className="ola-admin-input"
                                placeholder="Contoh: Bukti pembayaran tidak valid"
                                value={rejectForm.data.reason}
                                onChange={(e) =>
                                    rejectForm.setData('reason', e.target.value)
                                }
                            />
                        </div>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            style={{
                                background: 'var(--ola-red)',
                                borderColor: 'var(--ola-red)',
                            }}
                            disabled={rejectForm.processing}
                        >
                            {rejectForm.processing
                                ? 'Membatalkan...'
                                : 'Konfirmasi Batalkan'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>
            {/* Kitchen Cancel Order Modal */}
            <Dialog
                open={cancelTarget !== null}
                onOpenChange={(open) => !open && setCancelTarget(null)}
            >
                <DialogContent className="ola-admin-dialog">
                    <DialogHeader>
                        <DialogTitle>Batalkan Pesanan di Antrian</DialogTitle>
                        <DialogDescription>
                            Pesanan #{cancelTarget?.orderNumber} akan dibatalkan
                            dan stok varian akan dikembalikan otomatis jika
                            sudah dibayar.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={submitCancel}
                        className="flex flex-col gap-4"
                    >
                        <div className="ola-admin-field">
                            <label htmlFor="cancel-note">
                                Alasan Pembatalan (wajib)
                            </label>
                            <input
                                id="cancel-note"
                                type="text"
                                className="ola-admin-input"
                                placeholder="Contoh: Bahan habis mendadak"
                                value={cancelForm.data.note}
                                onChange={(e) =>
                                    cancelForm.setData('note', e.target.value)
                                }
                                required
                            />
                            {cancelForm.errors.note && (
                                <p className="ola-admin-error">
                                    {cancelForm.errors.note}
                                </p>
                            )}
                        </div>
                        <button
                            type="submit"
                            className="ola-admin-btn-primary"
                            style={{
                                background: 'var(--ola-red)',
                                borderColor: 'var(--ola-red)',
                            }}
                            disabled={cancelForm.processing}
                        >
                            {cancelForm.processing
                                ? 'Membatalkan...'
                                : 'Konfirmasi Batalkan'}
                        </button>
                    </form>
                </DialogContent>
            </Dialog>
            <LiveSyncToast
                notice={sync.notice}
                onDismiss={sync.dismissToast}
            />
        </AdminLayout>
    );
}
