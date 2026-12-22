import { Button } from '@/components/ui/button';
import { about, services } from '@/routes';
import { shop } from '@/routes/otoms';
import { ActionLink } from './action-link';

export type StorefrontPage =
    | 'home'
    | 'orders'
    | 'products'
    | 'services'
    | 'about';

type Props = {
    accountHref: string;
    accountLabel: string;
    cartHref: string;
    ordersHref: string;
    notificationsHref: string;
    active: StorefrontPage;
    cartCount?: number;
};

export function SiteHeader({
    accountHref,
    accountLabel,
    cartHref,
    ordersHref,
    notificationsHref,
    active,
    cartCount,
}: Props) {
    const usesCatalogIcons = active === 'products' || active === 'about';

    return (
        <header
            id="top"
            className={`ola-container ola-site-header ola-site-header--${active}`}
        >
            <a
                href="/"
                className="ola-wordmark"
                aria-label="Ola Toast, halaman utama"
            >
                ola toast.
            </a>
            <nav aria-label="Navigasi utama" className="ola-site-nav">
                <a
                    href="/"
                    aria-current={active === 'home' ? 'page' : undefined}
                >
                    Home
                </a>
                <a
                    href={active === 'products' ? '#produk' : shop.url()}
                    aria-current={active === 'products' ? 'page' : undefined}
                >
                    Produk
                </a>
                <a
                    href={services.url()}
                    aria-current={active === 'services' ? 'page' : undefined}
                >
                    Layanan
                </a>
                <a
                    href={about.url()}
                    aria-current={active === 'about' ? 'page' : undefined}
                >
                    Tentang Kami
                </a>
                <a href={active === 'orders' ? '/#kontak' : '#kontak'}>
                    Contact
                </a>
                <a
                    href={active === 'orders' ? '#order-title' : ordersHref}
                    aria-current={active === 'orders' ? 'page' : undefined}
                >
                    My Order
                </a>
            </nav>
            <div className="ola-site-actions">
                <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="ola-icon-button"
                >
                    <a href={notificationsHref} aria-label="Notifikasi">
                        <img
                            src={
                                usesCatalogIcons
                                    ? '/ola-toast/products-bell.svg'
                                    : '/ola-toast/bell.svg'
                            }
                            alt=""
                        />
                    </a>
                </Button>
                <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="ola-icon-button"
                >
                    <a
                        href={cartHref}
                        aria-label={
                            cartCount
                                ? `Keranjang, ${cartCount} item`
                                : 'Keranjang'
                        }
                    >
                        <img
                            src={
                                usesCatalogIcons
                                    ? '/ola-toast/products-cart.svg'
                                    : '/ola-toast/cart.svg'
                            }
                            alt=""
                        />
                        {!!cartCount && (
                            <span className="ola-cart-badge">{cartCount}</span>
                        )}
                    </a>
                </Button>
                <ActionLink
                    href={accountHref}
                    arrow={
                        usesCatalogIcons
                            ? 'products-arrow'
                            : active === 'orders' || active === 'services'
                              ? 'checkout-arrow'
                              : 'button-arrow'
                    }
                    className="ola-account"
                >
                    {accountLabel}
                </ActionLink>
            </div>
        </header>
    );
}
