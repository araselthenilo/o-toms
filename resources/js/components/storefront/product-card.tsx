import { useState } from 'react';
import type { ReactNode } from 'react';

const rupiah = new Intl.NumberFormat('id-ID');

export function formatRupiah(price: number) {
    return 'Rp' + rupiah.format(price);
}

export function ProductPhoto({
    src,
    fallback,
    alt,
    loading,
}: {
    src: string | null;
    fallback: string | null;
    alt: string;
    loading?: 'lazy' | 'eager';
}) {
    const [failed, setFailed] = useState<string[]>([]);
    const image = [src, fallback, '/images/placeholder-toast.svg'].find(
        (source) => source && !failed.includes(source),
    );

    if (!image) {
        return <p className="ola-product-photo-empty">Foto belum tersedia</p>;
    }

    return (
        <img
            key={image}
            src={image}
            alt={alt}
            loading={loading}
            onError={() => setFailed((sources) => [...sources, image])}
        />
    );
}

export function ProductCard({
    product,
    categoryLabel,
    children,
}: {
    product: {
        name: string;
        badge: string;
        image: string | null;
        fallbackImage: string | null;
        description: string | null;
        price: number | null;
    };
    categoryLabel?: string;
    children?: ReactNode;
}) {
    return (
        <article className="ola-product-card">
            <div className="ola-product-photo">
                <ProductPhoto
                    src={product.image}
                    fallback={product.fallbackImage}
                    alt={product.name}
                    loading="lazy"
                />
                <span>{product.badge}</span>
            </div>
            <div className="ola-product-copy">
                {categoryLabel && (
                    <span className="ola-eyebrow">{categoryLabel}</span>
                )}
                <h3>{product.name}</h3>
                {product.description && <p>{product.description}</p>}
                <div className="ola-product-bottom">
                    {product.price !== null && (
                        <strong>{formatRupiah(product.price)}</strong>
                    )}
                    {children}
                </div>
            </div>
        </article>
    );
}
