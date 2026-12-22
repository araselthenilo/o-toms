import { router, useForm, usePage } from '@inertiajs/react';
import { Content } from '@radix-ui/react-dialog';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { login } from '@/routes';
import { add } from '@/routes/otoms/cart';
import { formatRupiah, ProductCard, ProductPhoto } from './product-card';
import '../../../css/ola-product-dialog.css';

type Variant = { id: number; size: string; price: number; available: number };
type Topping = { id: number; name: string; price: number };
export type Menu = {
    id: number;
    name: string;
    category: string;
    description: string | null;
    image: string | null;
    fallbackImage: string | null;
    badge: string;
    variants: Variant[];
};

export type Catalog = {
    menus: Menu[];
    toppings: Topping[];
    canOrder: boolean;
    requiresLogin: boolean;
};

export function catalogSearch(url: string) {
    return new URL(url, 'http://storefront.local');
}

export function CatalogProductCard({
    menu,
    toppings,
    canOrder,
    requiresLogin,
    showCategory,
}: {
    menu: Menu;
    toppings: Topping[];
    canOrder: boolean;
    requiresLogin: boolean;
    showCategory?: boolean;
}) {
    const { url } = usePage();
    const search = catalogSearch(url).searchParams;
    const resuming = search.get('product') === String(menu.id);
    const initial =
        (resuming
            ? menu.variants.find(
                  (variant) =>
                      String(variant.id) === search.get('variant') &&
                      variant.available > 0,
              )
            : undefined) ??
        menu.variants.find((variant) => variant.available > 0) ??
        menu.variants[0];
    const desiredQuantity = resuming ? Number(search.get('quantity')) : 1;
    const requestedToppings = resuming ? search.getAll('topping') : [];
    const [open, setOpen] = useState(resuming);
    const form = useForm({
        variant_id: initial?.id ?? null,
        quantity:
            initial?.available && Number.isInteger(desiredQuantity)
                ? Math.max(1, Math.min(initial.available, desiredQuantity))
                : 1,
        topping_ids: toppings
            .filter((topping) => requestedToppings.includes(String(topping.id)))
            .map((topping) => topping.id)
            .slice(0, 30),
        open_checkout: false,
    });

    const variant =
        menu.variants.find(({ id }) => id === form.data.variant_id) ?? initial;
    const toppingTotal = toppings.reduce(
        (sum, topping) =>
            form.data.topping_ids.includes(topping.id)
                ? sum + topping.price
                : sum,
        0,
    );
    const available = variant?.available ?? 0;

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (requiresLogin) {
            const back = catalogSearch(url);
            back.searchParams.set('product', String(menu.id));
            back.searchParams.set('variant', String(variant?.id ?? ''));
            back.searchParams.set('quantity', String(form.data.quantity));
            back.searchParams.delete('topping');
            form.data.topping_ids.forEach((id) =>
                back.searchParams.append('topping', String(id)),
            );
            back.hash = 'produk';
            router.visit(
                login.url({
                    query: {
                        return_to: back.pathname + back.search + back.hash,
                    },
                }),
            );
            return;
        }
        if (!canOrder || !available) return;

        const button = (event.nativeEvent as SubmitEvent).submitter;
        form.transform((data) => ({
            ...data,
            open_checkout: button?.getAttribute('value') === 'checkout',
        }));
        form.post(add.url(), { preserveScroll: 'errors' });
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                if (!next && resuming) {
                    const clean = catalogSearch(url);
                    ['product', 'variant', 'quantity', 'topping'].forEach(
                        (key) => clean.searchParams.delete(key),
                    );
                    router.replace({
                        url: clean.pathname + clean.search + clean.hash,
                        preserveState: true,
                        preserveScroll: true,
                    });
                }
            }}
        >
            <ProductCard
                product={{
                    ...menu,
                    price:
                        (
                            menu.variants.find((item) => item.available > 0) ??
                            initial
                        )?.price ?? null,
                }}
                categoryLabel={showCategory ? menu.category : undefined}
            >
                <DialogTrigger asChild>
                    <Button
                        type="button"
                        className="ola-button ola-product-choose"
                        aria-label={`Pilih ${menu.name}`}
                    >
                        {menu.variants.some((item) => item.available > 0)
                            ? 'Pilih +'
                            : 'Habis'}
                    </Button>
                </DialogTrigger>
            </ProductCard>

            <DialogPortal>
                <DialogOverlay className="ola-choice-overlay" />
                <Content className="ola-toast ola-choice" lang="id">
                    <div className="ola-choice-photo">
                        <ProductPhoto
                            src={menu.image}
                            fallback={menu.fallbackImage}
                            alt={menu.name}
                        />
                        <DialogClose asChild>
                            <button
                                type="button"
                                className="ola-choice-close"
                                aria-label="Tutup detail pesanan"
                            >
                                <img
                                    src="/ola-toast/product-dialog-close.svg"
                                    alt=""
                                />
                                <span aria-hidden="true">×</span>
                            </button>
                        </DialogClose>
                    </div>
                    <form className="ola-choice-content" onSubmit={submit}>
                        <p className="ola-eyebrow">Detail pesanan</p>
                        <DialogTitle className="ola-choice-title">
                            Order detail
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            Pilih varian, jumlah, dan topping untuk {menu.name}.
                        </DialogDescription>
                        <div className="ola-choice-grid">
                            <div className="ola-choice-details">
                                <dl>
                                    <div>
                                        <dt>ID Produk</dt>
                                        <dd>
                                            #{String(menu.id).padStart(4, '0')}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Nama Item</dt>
                                        <dd>{menu.name}</dd>
                                    </div>
                                    <div>
                                        <dt>Varian</dt>
                                        <dd>
                                            {menu.variants.length > 1 ? (
                                                <select
                                                    aria-label="Varian"
                                                    value={variant?.id}
                                                    onChange={(event) => {
                                                        form.setData({
                                                            ...form.data,
                                                            variant_id: Number(
                                                                event.target
                                                                    .value,
                                                            ),
                                                            quantity: 1,
                                                        });
                                                    }}
                                                >
                                                    {menu.variants.map(
                                                        (item) => (
                                                            <option
                                                                key={item.id}
                                                                value={item.id}
                                                                disabled={
                                                                    !item.available
                                                                }
                                                            >
                                                                {item.size} ·{' '}
                                                                {formatRupiah(
                                                                    item.price,
                                                                )}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            ) : (
                                                (variant?.size ?? '—')
                                            )}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Stok</dt>
                                        <dd>
                                            {available ? 'Tersedia' : 'Habis'}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                            <div className="ola-choice-quantity">
                                <p>Quantity</p>
                                <div
                                    className="ola-choice-stepper"
                                    role="group"
                                    aria-label="Jumlah"
                                >
                                    <button
                                        type="button"
                                        aria-label="Kurangi jumlah"
                                        disabled={form.data.quantity <= 1}
                                        onClick={() =>
                                            form.setData(
                                                'quantity',
                                                form.data.quantity - 1,
                                            )
                                        }
                                    >
                                        −
                                    </button>
                                    <span aria-live="polite">
                                        {form.data.quantity}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label="Tambah jumlah"
                                        disabled={
                                            form.data.quantity >= available
                                        }
                                        onClick={() =>
                                            form.setData(
                                                'quantity',
                                                form.data.quantity + 1,
                                            )
                                        }
                                    >
                                        +
                                    </button>
                                </div>
                                <strong aria-live="polite">
                                    {variant
                                        ? formatRupiah(
                                              (variant.price + toppingTotal) *
                                                  form.data.quantity,
                                          )
                                        : '—'}
                                </strong>
                            </div>
                        </div>
                        <details className="ola-choice-toppings">
                            <summary>Custom topping</summary>
                            {toppings.length ? (
                                <div>
                                    {toppings.map((topping) => (
                                        <label key={topping.id}>
                                            <input
                                                type="checkbox"
                                                checked={form.data.topping_ids.includes(
                                                    topping.id,
                                                )}
                                                disabled={
                                                    form.data.topping_ids
                                                        .length >= 30 &&
                                                    !form.data.topping_ids.includes(
                                                        topping.id,
                                                    )
                                                }
                                                onChange={(event) =>
                                                    form.setData(
                                                        'topping_ids',
                                                        event.target.checked
                                                            ? [
                                                                  ...form.data
                                                                      .topping_ids,
                                                                  topping.id,
                                                              ]
                                                            : form.data.topping_ids.filter(
                                                                  (id) =>
                                                                      id !==
                                                                      topping.id,
                                                              ),
                                                    )
                                                }
                                            />
                                            {topping.name} ·{' '}
                                            {formatRupiah(topping.price)}
                                        </label>
                                    ))}
                                </div>
                            ) : (
                                <p>Belum ada topping tambahan.</p>
                            )}
                        </details>
                        {!canOrder && !requiresLogin && (
                            <p className="ola-choice-message">
                                Hanya akun pelanggan aktif yang dapat memesan.
                            </p>
                        )}
                        {requiresLogin && (
                            <p className="ola-choice-message">
                                Masuk untuk melanjutkan pesanan.
                            </p>
                        )}
                        {Object.values(form.errors).map((error, index) => (
                            <p
                                key={index}
                                className="ola-choice-message"
                                role="alert"
                            >
                                {error}
                            </p>
                        ))}
                        <div className="ola-choice-actions">
                            <button
                                type="submit"
                                value="cart"
                                disabled={
                                    form.processing ||
                                    !available ||
                                    (!canOrder && !requiresLogin)
                                }
                            >
                                Masukkan Keranjang
                            </button>
                            <button
                                type="submit"
                                value="checkout"
                                disabled={
                                    form.processing ||
                                    !available ||
                                    (!canOrder && !requiresLogin)
                                }
                            >
                                Pesan sekarang
                            </button>
                        </div>
                    </form>
                </Content>
            </DialogPortal>
        </Dialog>
    );
}
