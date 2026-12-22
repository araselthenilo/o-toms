import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/storefront/site-footer';
import {
    SiteHeader,
    type StorefrontPage,
} from '@/components/storefront/site-header';
import { login } from '@/routes';
import { cart, shop } from '@/routes/otoms';
import { payments } from '@/routes/otoms/admin';
import { index as notificationIndex } from '@/routes/otoms/notifications';
import { index as orderIndex } from '@/routes/otoms/orders';
import { edit as profile } from '@/routes/profile';
import '../../css/ola-toast.css';

type Props = {
    children: ReactNode;
    active: StorefrontPage;
    cartCount?: number;
};

export function StorefrontLayout({ children, active, cartCount }: Props) {
    const {
        props: { auth },
        url,
    } = usePage<{ auth: { user: { role: string } | null } }>();
    const admin = auth.user?.role === 'admin';
    const ordersHref = admin ? payments.url() : orderIndex.url();

    return (
        <div className="ola-toast" lang="id" data-storefront-page={active}>
            <SiteHeader
                active={active}
                accountHref={
                    auth.user
                        ? profile.url()
                        : login.url({ query: { return_to: url } })
                }
                accountLabel={auth.user ? 'Profil' : 'Masuk'}
                cartHref={admin ? payments.url() : cart.url()}
                notificationsHref={
                    admin ? payments.url() : notificationIndex.url()
                }
                ordersHref={ordersHref}
                cartCount={cartCount}
            />
            {children}
            <SiteFooter ordersHref={ordersHref} />
        </div>
    );
}

export function useStorefrontShopHref(): string {
    const { auth } = usePage<{ auth: { user: { role: string } | null } }>()
        .props;

    return auth.user?.role === 'admin' ? payments.url() : shop.url();
}
