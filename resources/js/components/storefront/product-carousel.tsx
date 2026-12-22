import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CatalogProductCard, type Catalog } from './catalog-product-card';
import { SectionHeading } from './section-heading';

const slideNumber = (number: number) => String(number).padStart(2, '0');

export function ProductCarousel({
    menus,
    toppings,
    canOrder,
    requiresLogin,
}: Catalog) {
    const track = useRef<HTMLDivElement>(null);
    const [category, setCategory] = useState<string | null>(null);
    const [index, setIndex] = useState(0);
    const categories = [null, ...new Set(menus.map((menu) => menu.category))];
    const visible = menus.filter(
        (product) => category === null || product.category === category,
    );

    function itemSpacing(element: HTMLDivElement): number {
        const card =
            element.firstElementChild?.getBoundingClientRect().width ?? 0;
        return (
            card + Number.parseFloat(getComputedStyle(element).columnGap || '0')
        );
    }

    function goToSlide(slide: number) {
        if (!track.current) return;

        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        track.current.scrollTo({
            left: slide * itemSpacing(track.current),
            behavior: reducedMotion ? 'instant' : 'smooth',
        });
    }

    function changeCategory(value: string | null) {
        track.current?.scrollTo({ left: 0, behavior: 'instant' });
        setCategory(value);
        setIndex(0);
    }

    return (
        <section
            id="produk"
            className="ola-container ola-products"
            aria-labelledby="ola-products-title"
        >
            <SectionHeading
                id="ola-products-title"
                label="02 / Produk pilihan"
                title={
                    <>
                        Pilih toast,
                        <br />
                        pilih bahagiamu.
                    </>
                }
                description={
                    <>
                        Dari manis klasik sampai gurih favorit.
                        <br />
                        Geser untuk menemukan teman ngemilmu.
                    </>
                }
            />
            <div className="ola-product-filters">
                <div role="group" aria-label="Kategori toast">
                    {categories.map((value) => (
                        <Button
                            key={value ?? 'all'}
                            type="button"
                            variant="outline"
                            className="ola-filter"
                            aria-pressed={category === value}
                            onClick={() => changeCategory(value)}
                        >
                            {value ?? 'Semua toast'}
                        </Button>
                    ))}
                </div>
                <p aria-live="polite">{visible.length} menu tersedia</p>
            </div>
            <div
                ref={track}
                id="ola-products-track"
                className="ola-product-track"
                role="region"
                aria-label="Daftar produk toast"
                tabIndex={0}
                onScroll={(event) => {
                    const element = event.currentTarget;
                    const spacing = itemSpacing(element);
                    if (spacing > 0) {
                        setIndex(
                            Math.min(
                                visible.length - 1,
                                Math.max(
                                    0,
                                    Math.round(element.scrollLeft / spacing),
                                ),
                            ),
                        );
                    }
                }}
            >
                {visible.map((product) => (
                    <CatalogProductCard
                        key={product.id}
                        menu={product}
                        toppings={toppings}
                        canOrder={canOrder}
                        requiresLogin={requiresLogin}
                    />
                ))}
                {!visible.length && <p>Belum ada menu tersedia.</p>}
            </div>
            <div className="ola-carousel-controls">
                <div className="ola-carousel-position">
                    {visible.map((product, slide) => (
                        <button
                            key={product.id}
                            type="button"
                            className="ola-carousel-dot"
                            aria-label={'Lihat ' + product.name}
                            aria-current={slide === index ? 'true' : undefined}
                            onClick={() => goToSlide(slide)}
                        />
                    ))}
                    {visible.length > 1 && (
                        <span>Geser untuk lihat rasa lainnya</span>
                    )}
                </div>
                <div className="ola-carousel-arrows">
                    <p aria-live="polite">
                        {slideNumber(visible.length ? index + 1 : 0)} /{' '}
                        {slideNumber(visible.length)}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="ola-carousel-arrow"
                        aria-label="Produk sebelumnya"
                        disabled={index === 0}
                        onClick={() => goToSlide(index - 1)}
                    >
                        <img src="/ola-toast/previous.svg" alt="" />
                    </Button>
                    <Button
                        type="button"
                        size="icon"
                        className="ola-carousel-arrow"
                        aria-label="Produk berikutnya"
                        disabled={index >= visible.length - 1}
                        onClick={() => goToSlide(index + 1)}
                    >
                        <img src="/ola-toast/next.svg" alt="" />
                    </Button>
                </div>
            </div>
        </section>
    );
}
