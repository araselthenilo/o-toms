import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/storefront/site-footer';
import {
    SiteHeader,
    type StorefrontPage,
} from '@/components/storefront/site-header';
import { login } from '@/routes';
import { cart, shop } from '@/routes/otoms';
import { dashboard as adminDashboard, orders as adminOrders } from '@/routes/otoms/admin';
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
        props: { auth, otoms },
        url,
    } = usePage<{
        auth: { user: { role: string } | null };
        otoms?: { cartCount?: number };
    }>();
    const admin = auth.user?.role === 'admin';
    const ordersHref = admin ? adminOrders.url() : orderIndex.url();
    const resolvedCartCount = otoms?.cartCount ?? cartCount ?? 0;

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
                cartHref={admin ? adminOrders.url() : cart.url()}
                notificationsHref={
                    admin ? adminDashboard.url() : notificationIndex.url()
                }
                ordersHref={ordersHref}
                cartCount={resolvedCartCount}
            />
            {children}
            <SiteFooter ordersHref={ordersHref} />
        </div>
    );
}

export function useStorefrontShopHref(): string {
    const { auth } = usePage<{ auth: { user: { role: string } | null } }>()
        .props;

    return auth.user?.role === 'admin' ? adminDashboard.url() : shop.url();
}
