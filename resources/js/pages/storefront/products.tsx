import { Head, usePage } from '@inertiajs/react';
import { useCallback, useState } from 'react';
import { LiveSyncToast } from '@/components/live-sync-toast';
import { ActionLink } from '@/components/storefront/action-link';
import {
    CatalogProductCard,
    catalogSearch,
    type Catalog,
} from '@/components/storefront/catalog-product-card';
import { SectionHeading } from '@/components/storefront/section-heading';
import { Button } from '@/components/ui/button';
import { useLiveSync } from '@/hooks/use-live-sync';
import { StorefrontLayout } from '@/layouts/storefront-layout';
import '../../../css/ola-shop.css';

const pageSize = 6;

export default function Products({
    menus,
    toppings,
    canOrder,
    requiresLogin,
}: Catalog) {
    const { url } = usePage();
    const [category, setCategory] = useState<string | null>(null);
    const [openDialogCount, setOpenDialogCount] = useState(0);
    const [page, setPage] = useState(() => {
        const selected = catalogSearch(url).searchParams.get('product');
        return Math.max(
            0,
            Math.floor(
                menus.findIndex(({ id }) => String(id) === selected) / pageSize,
            ),
        );
    });
    const handleDialogOpenChange = useCallback((isOpen: boolean) => {
        setOpenDialogCount((count) => Math.max(0, count + (isOpen ? 1 : -1)));
    }, []);
    const liveSignature = menus
        .map(
            (menu) =>
                `${menu.id}:${menu.variants
                    .map((variant) => `${variant.id}=${variant.available}`)
                    .join(',')}`,
        )
        .join('|');
    const sync = useLiveSync({
        only: ['menus', 'toppings'],
        signature: liveSignature,
        intervalMs: 20000,
        enabled: openDialogCount === 0,
        changeMessage: {
            title: 'Stok Katalog Diperbarui',
            description: 'Ketersediaan menu baru saja diperbarui.',
            sound: 'default',
        },
    });
    const categories = [...new Set(menus.map((menu) => menu.category))];
    const filtered = menus.filter(
        (menu) => !category || menu.category === category,
    );
    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, pageCount - 1);
    const visible = filtered.slice(
        currentPage * pageSize,
        (currentPage + 1) * pageSize,
    );

    function filter(nextCategory: string | null) {
        setCategory(nextCategory);
        setPage(0);
    }

    return (
        <StorefrontLayout active="products">
            <Head title="Produk Kami" />
            <main className="ola-catalog">
                <section
                    className="ola-catalog-hero ola-hero-border"
                    aria-labelledby="product-title"
                >
                    <div className="ola-catalog-hero-panel">
                        <div>
                            <p className="ola-eyebrow">
                                Menu hangat setiap hari
                            </p>
                            <h1 id="product-title" className="ola-display">
                                Produk Kami
                            </h1>
                            <p>
                                Pilih rasa favoritmu. Kami panggang hangat saat
                                kamu pesan.
                            </p>
                        </div>
                        <figure>
                            <img
                                src="/ola-toast/honey-butter-toast.png"
                                alt="Honey Butter Toast khas Ola Toast"
                            />
                            <figcaption>
                                fresh &amp;
                                <br />
                                toasty
                            </figcaption>
                        </figure>
                    </div>
                </section>
                <section
                    className="ola-catalog-menu ola-container"
                    id="produk"
                    aria-labelledby="product-menu"
                >
                    <SectionHeading
                        id="product-menu"
                        label="02 / Produk pilihan"
                        title={
                            <>
                                Lihat Produk
                                <br />
                                Berdasarkan Kategori
                            </>
                        }
                        description="Dari manis klasik sampai gurih favorit. Temukan teman ngemil yang paling pas untuk harimu."
                    />
                    <div className="ola-product-filters">
                        <div role="group" aria-label="Filter kategori produk">
                            <Button
                                className="ola-filter"
                                aria-pressed={category === null}
                                onClick={() => filter(null)}
                            >
                                Semua toast
                            </Button>
                            {categories.map((name) => (
                                <Button
                                    className="ola-filter"
                                    aria-pressed={category === name}
                                    key={name}
                                    onClick={() => filter(name)}
                                >
                                    {name}
                                </Button>
                            ))}
                        </div>
                        <p aria-live="polite">
                            {filtered.length} menu tersedia
                        </p>
                    </div>
                    <div
                        className={`ola-catalog-board${sync.justUpdated ? ' ola-sync-updated' : ''}`}
                    >
                        <div className="ola-board-heading" aria-hidden="true">
                            <span className="ola-board-dots">
                                <i />
                                <i />
                                <i />
                            </span>
                            <span>olatoast.menu / produk</span>
                        </div>
                        {visible.length ? (
                            <div className="ola-catalog-grid">
                                {visible.map((menu) => (
                                    <CatalogProductCard
                                        key={menu.id}
                                        menu={menu}
                                        toppings={toppings}
                                        canOrder={canOrder}
                                        requiresLogin={requiresLogin}
                                        showCategory
                                        onDialogOpenChange={
                                            handleDialogOpenChange
                                        }
                                    />
                                ))}
                            </div>
                        ) : (
                            <p className="ola-shop-empty">
                                Belum ada menu tersedia.
                            </p>
                        )}
                        {visible.length > 0 && pageCount === 1 && (
                            <div className="ola-board-pages">
                                <span
                                    className="ola-board-single"
                                    aria-hidden="true"
                                />
                                <span>01 / 01</span>
                            </div>
                        )}
                        {pageCount > 1 && (
                            <nav
                                className="ola-board-pages"
                                aria-label="Halaman produk"
                            >
                                <div className="ola-board-dots">
                                    {Array.from(
                                        { length: pageCount },
                                        (_, index) => (
                                            <button
                                                type="button"
                                                key={index}
                                                aria-current={
                                                    index === currentPage
                                                        ? 'page'
                                                        : undefined
                                                }
                                                aria-label={`Halaman ${index + 1}`}
                                                onClick={() => setPage(index)}
                                            />
                                        ),
                                    )}
                                </div>
                                <span>
                                    {currentPage + 1} / {pageCount}
                                </span>
                            </nav>
                        )}
                    </div>
                </section>
                <section
                    className="ola-container ola-catalog-banner"
                    aria-labelledby="product-banner"
                >
                    <div>
                        <p className="ola-eyebrow">
                            Masih bingung pilih yang mana?
                        </p>
                        <h2 id="product-banner" className="ola-display">
                            Mulai dari yang
                            <br />
                            paling kamu suka.
                        </h2>
                    </div>
                    <p>
                        Manis untuk teman santai, gurih untuk isi energi.
                        Semuanya dipanggang hangat khusus untukmu.
                    </p>
                    <ActionLink
                        href="#produk"
                        arrow="products-arrow"
                        onClick={() => filter(null)}
                    >
                        Lihat semua menu
                    </ActionLink>
                </section>
            </main>
            <LiveSyncToast
                notice={sync.notice}
                onDismiss={sync.dismissToast}
            />
        </StorefrontLayout>
    );
}
