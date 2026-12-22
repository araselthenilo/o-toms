import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    Plus,
    Receipt,
    Store,
    Trash2,
    XCircle,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { OlaSelect } from '@/components/ola-select';
import { formatRupiah } from '@/components/storefront/product-card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
    filter: 'all' | 'unpaid' | 'processing' | 'completed';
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
};

const orderDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
});

function fulfillmentLabel(type: OrderRow['fulfillmentType']): string {
    if (type === 'dine_in') return 'Dine-in';
    if (type === 'delivery') return 'Delivery';
    return 'Pickup';
}

function statusBadgeClass(status: string): string {
    if (status === 'completed') return 'is-ok';
    if (status === 'cancelled') return 'is-out';
    if (status === 'awaiting_payment' || status === 'payment_review') {
        return 'is-low';
    }
    return 'is-muted';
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
    const [verifyTarget, setVerifyTarget] = useState<OrderRow | null>(null);
    const [rejectTarget, setRejectTarget] = useState<OrderRow | null>(null);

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
        { key: 'processing', label: 'Diproses' },
        { key: 'completed', label: 'Selesai' },
    ];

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
            <section className="ola-admin-panel">
                <div className="ola-admin-panel-header">
                    <div>
                        <h2 className="ola-admin-panel-title">
                            Daftar Pesanan
                        </h2>
                        <p className="ola-admin-panel-meta">
                            Pesanan kasir on-site dan pesanan online pelanggan.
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

                    {orders.data.map((order) => (
                        <article
                            key={order.id}
                            className="ola-admin-order-row"
                        >
                            <div className="ola-admin-order-top">
                                <div>
                                    <div className="ola-admin-order-meta">
                                        <strong style={{ fontSize: 16 }}>
                                            #{order.orderNumber}
                                        </strong>
                                        <span className="ola-admin-badge is-muted">
                                            {order.salesChannel === 'on_site' ? (
                                                <>
                                                    <Store
                                                        size={11}
                                                        style={{ marginRight: 4 }}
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
                                        <span className="ola-admin-badge is-muted">
                                            {fulfillmentLabel(
                                                order.fulfillmentType,
                                            )}
                                        </span>
                                        <span
                                            className={`ola-admin-badge ${statusBadgeClass(order.orderStatus)}`}
                                        >
                                            {order.statusLabel}
                                        </span>
                                    </div>
                                    <p
                                        className="ola-admin-menu-sub"
                                        style={{ marginTop: 6 }}
                                    >
                                        {order.customerName}
                                        {order.deliveryPhone
                                            ? ` · ${order.deliveryPhone}`
                                            : ''}
                                        {order.createdAt
                                            ? ` · ${orderDate.format(new Date(order.createdAt))}`
                                            : ''}
                                    </p>
                                </div>

                                <div
                                    style={{
                                        textAlign: 'right',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'flex-end',
                                        gap: 8,
                                    }}
                                >
                                    <strong
                                        style={{
                                            fontFamily:
                                                'var(--ola-display-font)',
                                            fontSize: 24,
                                            lineHeight: 1,
                                        }}
                                    >
                                        {formatRupiah(order.totalPrice)}
                                    </strong>

                                    {(order.canVerify || order.canReject) && (
                                        <div className="ola-admin-row-actions">
                                            {order.canReject && (
                                                <button
                                                    type="button"
                                                    className="ola-admin-btn-ghost-danger"
                                                    onClick={() =>
                                                        openRejectModal(order)
                                                    }
                                                >
                                                    <XCircle size={15} />
                                                    <span>Tolak</span>
                                                </button>
                                            )}
                                            {order.canVerify &&
                                                order.orderStatus ===
                                                    'awaiting_payment' && (
                                                    <button
                                                        type="button"
                                                        className="ola-admin-btn-primary"
                                                        style={{
                                                            minHeight: 38,
                                                            padding: '0 16px',
                                                            fontSize: 13,
                                                        }}
                                                        onClick={() =>
                                                            openVerifyModal(
                                                                order,
                                                            )
                                                        }
                                                    >
                                                        <CheckCircle2
                                                            size={15}
                                                        />
                                                        <span>
                                                            Verifikasi Bayar
                                                        </span>
                                                    </button>
                                                )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="ola-admin-order-items">
                                {order.items.map((item) => (
                                    <div
                                        key={item.id}
                                        className="ola-admin-order-item-line"
                                    >
                                        <span>
                                            <strong>
                                                {item.quantity}× {item.menuName}
                                            </strong>{' '}
                                            ({item.size})
                                            {item.toppings.length > 0 &&
                                                ` + ${item.toppings.join(', ')}`}
                                        </span>
                                        <span>
                                            {formatRupiah(item.subtotalPrice)}
                                        </span>
                                    </div>
                                ))}
                                {order.customNote && (
                                    <p
                                        style={{
                                            marginTop: 4,
                                            paddingTop: 6,
                                            borderTop:
                                                '1px dashed var(--ola-border)',
                                            color: 'var(--ola-muted)',
                                            fontSize: 12.5,
                                        }}
                                    >
                                        <Receipt
                                            size={12}
                                            style={{
                                                display: 'inline',
                                                marginRight: 4,
                                            }}
                                        />
                                        Catatan: {order.customNote}
                                    </p>
                                )}
                            </div>
                        </article>
                    ))}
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
                    style={{ maxWidth: 640, maxHeight: '90vh', overflowY: 'auto' }}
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
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: 12,
                            }}
                        >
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
                                    onValueChange={(value) =>
                                        createForm.setData(
                                            'payment_method',
                                            value as 'cash' | 'qris',
                                        )
                                    }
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

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1fr',
                                gap: 12,
                            }}
                        >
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
                                    type="text"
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
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '1fr 84px auto',
                                            gap: 8,
                                            alignItems: 'center',
                                        }}
                                    >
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
                                        <input
                                            type="number"
                                            min={1}
                                            max={99}
                                            className="ola-admin-input"
                                            value={line.quantity}
                                            onChange={(e) =>
                                                updateDraftLine(line.key, {
                                                    quantity: Math.max(
                                                        1,
                                                        Number.parseInt(
                                                            e.target.value,
                                                            10,
                                                        ) || 1,
                                                    ),
                                                })
                                            }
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
                            <input
                                id="verify-amount"
                                type="number"
                                min={0}
                                className="ola-admin-input"
                                value={verifyForm.data.received_amount}
                                onChange={(e) =>
                                    verifyForm.setData(
                                        'received_amount',
                                        e.target.value,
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
        </AdminLayout>
    );
}
