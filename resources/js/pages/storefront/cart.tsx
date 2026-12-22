import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ActionLink } from '@/components/storefront/action-link';
import { formatRupiah } from '@/components/storefront/product-card';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { CustomerPageHeader } from '@/components/storefront/customer-page-header';
import { edit as profile } from '@/routes/profile';
import { checkout, shop } from '@/routes/otoms';
import { change } from '@/routes/otoms/cart';
import '../../../css/ola-toast.css';
import '../../../css/ola-shop.css';

type CartLine = {
    id: number;
    name: string;
    size: string;
    image: string | null;
    toppings: string[];
    quantity: number;
    selected: boolean;
    available: number;
    total: number;
};

function CheckoutDialog({
    lines,
    requestId,
    disabled,
    showInitially,
    children,
}: {
    lines: CartLine[];
    requestId: string;
    disabled: boolean;
    showInitially?: boolean;
    children: ReactNode;
}) {
    const form = useForm({
        fulfillment_type: 'pickup',
        delivery_address: '',
        delivery_phone: '',
        custom_note: '',
    });
    const delivery = form.data.fulfillment_type === 'delivery';
    const total = lines.reduce((sum, line) => sum + line.total, 0);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.transform((data) => ({
            ...data,
            request_id: requestId,
            line_ids: lines.map(({ id }) => id),
        }));
        form.post(checkout.url(), { preserveScroll: true });
    }

    return (
        <Dialog
            defaultOpen={showInitially && !disabled}
            onOpenChange={(open) => {
                if (!open) form.clearErrors();
            }}
        >
            <DialogTrigger asChild>
                <Button
                    className="ola-button ola-order-now"
                    disabled={disabled}
                >
                    {children}
                </Button>
            </DialogTrigger>
            <DialogContent className="ola-toast ola-shop-dialog" lang="id">
                <DialogTitle>Checkout</DialogTitle>
                <DialogDescription>
                    {lines.length} item · {formatRupiah(total)}
                </DialogDescription>
                <form className="ola-shop-form" onSubmit={submit}>
                    <label>
                        Cara menerima pesanan
                        <select
                            value={form.data.fulfillment_type}
                            onChange={(event) =>
                                form.setData(
                                    'fulfillment_type',
                                    event.target.value,
                                )
                            }
                        >
                            <option value="pickup">Ambil sendiri</option>
                            <option value="delivery">Diantar</option>
                        </select>
                    </label>
                    {delivery && (
                        <>
                            <label>
                                Alamat pengantaran
                                <textarea
                                    required
                                    maxLength={1000}
                                    value={form.data.delivery_address}
                                    onChange={(event) =>
                                        form.setData(
                                            'delivery_address',
                                            event.target.value,
                                        )
                                    }
                                />
                            </label>
                            <label>
                                Nomor telepon
                                <input
                                    type="tel"
                                    autoComplete="tel"
                                    required
                                    maxLength={32}
                                    value={form.data.delivery_phone}
                                    onChange={(event) =>
                                        form.setData(
                                            'delivery_phone',
                                            event.target.value,
                                        )
                                    }
                                />
                            </label>
                        </>
                    )}
                    <label>
                        Catatan pesanan
                        <textarea
                            maxLength={500}
                            value={form.data.custom_note}
                            onChange={(event) =>
                                form.setData('custom_note', event.target.value)
                            }
                        />
                    </label>
                    {Object.values(form.errors).map((error, index) => (
                        <p key={index} role="alert">
                            {error}
                        </p>
                    ))}
                    <Button
                        type="submit"
                        className="ola-button"
                        disabled={form.processing}
                    >
                        Lanjut ke pembayaran QRIS
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export default function Cart({
    lines,
    requestId,
    customerName,
    openCheckoutLine,
}: {
    lines: CartLine[];
    requestId: string;
    customerName: string;
    openCheckoutLine: number | null;
}) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [promoMessage, setPromoMessage] = useState('');
    const selected = lines.filter((line) => line.selected);
    const subtotal = selected.reduce((sum, line) => sum + line.total, 0);

    function updateLine(
        line: CartLine,
        quantity: number,
        isSelected = line.selected,
    ) {
        setPending(true);
        setError('');
        router.patch(
            change.url(line.id),
            { quantity, is_selected: isSelected },
            {
                preserveScroll: true,
                onError: (errors) => {
                    setError(Object.values(errors).join(' '));
                },
                onFinish: () => {
                    setPending(false);
                },
            },
        );
    }

    return (
        <div className="ola-toast ola-cart" lang="id">
            <Head title="Keranjang Saya" />
            <CustomerPageHeader
                title="Keranjang Saya"
                label="Pesanan user"
                name={customerName}
            />
            <main className="ola-cart-container ola-cart-main">
                <div className="ola-cart-intro">
                    <div>
                        <p className="ola-eyebrow">Pilihan hangatmu</p>
                        <h1 className="ola-display">Keranjang Saya.</h1>
                        <p>
                            Periksa kembali pesanan, atur jumlah, lalu lanjutkan
                            saat semuanya sudah pas.
                        </p>
                    </div>
                    <div className="ola-cart-count" aria-live="polite">
                        <strong>
                            {String(selected.length).padStart(2, '0')}
                        </strong>
                        <span>item dipilih</span>
                    </div>
                </div>
                {error && (
                    <p className="ola-cart-error" role="alert">
                        {error}
                    </p>
                )}
                {lines.length ? (
                    <div className="ola-cart-grid">
                        <section
                            aria-label="Isi keranjang"
                            className="ola-cart-lines"
                        >
                            {lines.map((line) => (
                                <article
                                    className="ola-cart-line"
                                    key={line.id}
                                >
                                    <div className="ola-cart-photo">
                                        {line.image && (
                                            <img src={line.image} alt="" />
                                        )}
                                    </div>
                                    <div className="ola-cart-line-copy">
                                        <label className="ola-eyebrow ola-cart-select">
                                            <input
                                                type="checkbox"
                                                aria-label={`Sertakan ${line.name}, ${line.size} dalam checkout`}
                                                checked={line.selected}
                                                disabled={pending}
                                                onChange={(event) =>
                                                    updateLine(
                                                        line,
                                                        line.quantity,
                                                        event.target.checked,
                                                    )
                                                }
                                            />
                                            Ola Toast · #
                                            {String(line.id).padStart(4, '0')}
                                        </label>
                                        <h2>{line.name}</h2>
                                        <p>
                                            {[line.size, ...line.toppings].join(
                                                ' · ',
                                            )}
                                        </p>
                                        {line.quantity > line.available && (
                                            <p>
                                                Stok tersedia: {line.available}
                                            </p>
                                        )}
                                        <button
                                            type="button"
                                            className="ola-cart-remove"
                                            disabled={pending}
                                            onClick={() => updateLine(line, 0)}
                                        >
                                            Hapus
                                            <span className="sr-only">
                                                {' '}
                                                {line.name}
                                            </span>
                                        </button>
                                    </div>
                                    <div className="ola-cart-line-actions">
                                        <div
                                            className="ola-cart-stepper"
                                            role="group"
                                            aria-label={`Jumlah ${line.name}`}
                                        >
                                            <button
                                                type="button"
                                                aria-label={`Kurangi jumlah ${line.name}`}
                                                disabled={
                                                    pending ||
                                                    line.quantity <= 1
                                                }
                                                onClick={() =>
                                                    updateLine(
                                                        line,
                                                        line.quantity - 1,
                                                    )
                                                }
                                            >
                                                −
                                            </button>
                                            <span>{line.quantity}</span>
                                            <button
                                                type="button"
                                                aria-label={`Tambah jumlah ${line.name}`}
                                                disabled={
                                                    pending ||
                                                    line.quantity >=
                                                        line.available
                                                }
                                                onClick={() =>
                                                    updateLine(
                                                        line,
                                                        line.quantity + 1,
                                                    )
                                                }
                                            >
                                                +
                                            </button>
                                        </div>
                                        <strong>
                                            {formatRupiah(line.total)}
                                        </strong>
                                        <CheckoutDialog
                                            showInitially={
                                                line.id === openCheckoutLine
                                            }
                                            lines={[line]}
                                            requestId={requestId}
                                            disabled={
                                                pending ||
                                                line.quantity > line.available
                                            }
                                        >
                                            Pesan sekarang
                                        </CheckoutDialog>
                                    </div>
                                </article>
                            ))}
                        </section>
                        <aside
                            className="ola-cart-summary"
                            aria-labelledby="cart-summary-title"
                        >
                            <p className="ola-eyebrow">Ringkasan pesanan</p>
                            <h2 id="cart-summary-title">Total keranjang</h2>
                            <dl>
                                <div>
                                    <dt>Subtotal</dt>
                                    <dd>{formatRupiah(subtotal)}</dd>
                                </div>
                                <div>
                                    <dt>Biaya antar</dt>
                                    <dd>{formatRupiah(0)}</dd>
                                </div>
                            </dl>
                            <form
                                className="ola-cart-promo"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    setPromoMessage(
                                        'Saat ini belum ada kode promo yang aktif.',
                                    );
                                }}
                            >
                                <label htmlFor="promo">Kode promo</label>
                                <div>
                                    <input
                                        id="promo"
                                        placeholder="Coba HANGAT10"
                                        maxLength={50}
                                        required
                                        onChange={() => setPromoMessage('')}
                                    />
                                    <button type="submit">Pakai</button>
                                </div>
                                {promoMessage && (
                                    <p role="status">{promoMessage}</p>
                                )}
                            </form>
                            <div className="ola-cart-total">
                                <span>Total</span>
                                <strong>{formatRupiah(subtotal)}</strong>
                            </div>
                            <CheckoutDialog
                                lines={selected}
                                requestId={requestId}
                                disabled={
                                    pending ||
                                    !selected.length ||
                                    selected.some(
                                        (line) =>
                                            line.quantity > line.available,
                                    )
                                }
                            >
                                Checkout sekarang{' '}
                                <img
                                    src="/ola-toast/checkout-arrow.svg"
                                    alt=""
                                />
                            </CheckoutDialog>
                        </aside>
                    </div>
                ) : (
                    <div className="ola-shop-empty">
                        <p>Keranjangmu masih kosong.</p>
                        <ActionLink href={shop.url()}>Lihat menu</ActionLink>
                    </div>
                )}
            </main>
        </div>
    );
}
