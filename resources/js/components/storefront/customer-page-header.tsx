import { Link, usePage } from '@inertiajs/react';
import { home } from '@/routes';
import { cart } from '@/routes/otoms';
import { edit as profile } from '@/routes/profile';

export function CustomerPageHeader({
    title,
    label,
    name,
    onProfile,
}: {
    title: string;
    label: string;
    name: string;
    onProfile?: boolean;
}) {
    const { otoms } = usePage<{ otoms?: { cartCount?: number } }>().props;
    const cartCount = otoms?.cartCount ?? 0;

    const identity = (
        <>
            <div>
                <strong>{name}</strong>
                <small>Akun pelanggan</small>
            </div>
            <img src="/ola-toast/customer-profile.svg" alt="" />
        </>
    );

    return (
        <header className="ola-cart-header">
            <div className="ola-cart-container">
                <div className="ola-cart-heading">
                    <Link href={home.url()} className="ola-cart-back">
                        Kembali
                    </Link>
                    <div>
                        <p className="ola-eyebrow">{label}</p>
                        <strong>{title}</strong>
                    </div>
                </div>
                <div className="ola-cart-header-actions">
                    <Link
                        href={cart.url()}
                        className="ola-icon-button ola-cart-header-icon"
                        aria-label={
                            cartCount > 0
                                ? `Keranjang, ${cartCount} item`
                                : 'Keranjang'
                        }
                    >
                        <img src="/ola-toast/cart.svg" alt="" />
                        {cartCount > 0 && (
                            <span className="ola-cart-badge">{cartCount}</span>
                        )}
                    </Link>
                    {onProfile ? (
                        <div className="ola-cart-account">{identity}</div>
                    ) : (
                        <Link
                            href={profile.url()}
                            className="ola-cart-account"
                            aria-label="Profil pelanggan"
                        >
                            {identity}
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
}
