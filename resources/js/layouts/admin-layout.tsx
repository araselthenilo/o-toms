import { Link, usePage } from '@inertiajs/react';
import {
    ClipboardList,
    LayoutDashboard,
    LogOut,
    Menu,
    Package,
    User,
    Wallet,
    X,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import '../../css/ola-admin.css';

type AdminSection = 'dashboard' | 'orders' | 'stock' | 'finance' | 'profile';

const navItems: {
    key: AdminSection;
    label: string;
    href: string;
    icon: typeof Package;
}[] = [
    { key: 'dashboard', label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    {
        key: 'orders',
        label: 'Manajemen Pesanan',
        href: '/admin/orders',
        icon: ClipboardList,
    },
    {
        key: 'stock',
        label: 'Manajemen Stok',
        href: '/admin/stock',
        icon: Package,
    },
    {
        key: 'finance',
        label: 'Keuangan',
        href: '/admin/finance',
        icon: Wallet,
    },
    {
        key: 'profile',
        label: 'Profil',
        href: '/settings/profile',
        icon: User,
    },
];

export function AdminLayout({
    active,
    title,
    children,
}: {
    active: AdminSection;
    title: string;
    children: ReactNode;
}) {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const { auth } = usePage<{
        auth?: { user?: { name?: string; email?: string } };
    }>().props;
    const ActiveIcon =
        navItems.find((item) => item.key === active)?.icon ?? Package;

    return (
        <div className="ola-admin" lang="id">
            {sidebarOpen && (
                <div
                    className="ola-admin-backdrop"
                    aria-hidden="true"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={`ola-admin-sidebar${sidebarOpen ? '' : ' is-collapsed'}`}
                aria-label="Navigasi admin"
            >
                <div className="ola-admin-brand">
                    <Link href="/admin/stock" className="ola-admin-brand-wordmark">
                        Ola Toast
                    </Link>
                    <span className="ola-admin-brand-tag">Admin Panel</span>
                </div>

                <nav className="ola-admin-nav">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = item.key === active;
                        return (
                            <Link
                                key={item.key}
                                href={item.href}
                                className={`ola-admin-nav-link${isActive ? ' is-active' : ''}`}
                                aria-current={isActive ? 'page' : undefined}
                            >
                                <Icon size={18} strokeWidth={2.2} />
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="ola-admin-sidebar-footer">
                    {auth?.user?.name && (
                        <div style={{ padding: '0 8px' }}>
                            <p style={{ fontWeight: 700, fontSize: 13.5 }}>
                                {auth.user.name}
                            </p>
                            <p
                                style={{
                                    fontSize: 12,
                                    color: 'var(--ola-muted)',
                                }}
                            >
                                {auth.user.email}
                            </p>
                        </div>
                    )}
                    <Link
                        href="/logout"
                        method="post"
                        as="button"
                        className="ola-admin-nav-link"
                        style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer' }}
                    >
                        <LogOut size={18} strokeWidth={2.2} />
                        <span>Keluar</span>
                    </Link>
                </div>
            </aside>

            <div className="ola-admin-main-wrap">
                <header className="ola-admin-header">
                    <div className="ola-admin-header-left">
                        <button
                            type="button"
                            className="ola-admin-menu-btn"
                            aria-label={sidebarOpen ? 'Tutup menu' : 'Buka menu'}
                            onClick={() => setSidebarOpen((open) => !open)}
                        >
                            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
                        </button>
                        <div className="ola-admin-breadcrumb">
                            <ActiveIcon size={18} strokeWidth={2.2} />
                            <span>{title}</span>
                        </div>
                    </div>

                    <Link
                        href="/settings/profile"
                        className="ola-admin-profile-btn"
                        aria-label="Profil admin"
                        title="Profil admin"
                    >
                        <User size={19} strokeWidth={2.2} />
                    </Link>
                </header>

                <main className="ola-admin-content">{children}</main>
            </div>
        </div>
    );
}
