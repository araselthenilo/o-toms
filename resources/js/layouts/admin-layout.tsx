import { Link, usePage } from '@inertiajs/react';
import {
    ClipboardList,
    LayoutDashboard,
    LogOut,
    Package,
    PanelLeftClose,
    PanelLeftOpen,
    User,
    Wallet,
    X,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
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
    const [sidebarOpen, setSidebarOpen] = useState(() => {
        if (typeof window === 'undefined') return true;
        return window.innerWidth > 960;
    });
    const [isMobile, setIsMobile] = useState(() => {
        if (typeof window === 'undefined') return false;
        return window.innerWidth <= 960;
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const mq = window.matchMedia('(max-width: 960px)');
        const syncViewport = () => setIsMobile(mq.matches);
        syncViewport();
        mq.addEventListener('change', syncViewport);
        return () => mq.removeEventListener('change', syncViewport);
    }, []);

    useEffect(() => {
        if (!isMobile || !sidebarOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setSidebarOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isMobile, sidebarOpen]);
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
                    <div className="ola-admin-brand-text">
                        <Link
                            href="/admin"
                            className="ola-admin-brand-wordmark"
                            onClick={() => isMobile && setSidebarOpen(false)}
                        >
                            Ola Toast
                        </Link>
                        <span className="ola-admin-brand-tag">Admin Panel</span>
                    </div>
                    <button
                        type="button"
                        className="ola-admin-sidebar-close"
                        aria-label="Tutup menu navigasi"
                        onClick={() => setSidebarOpen(false)}
                    >
                        <X size={18} strokeWidth={2.2} />
                    </button>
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
                                onClick={() =>
                                    isMobile && setSidebarOpen(false)
                                }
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
                            aria-label={
                                sidebarOpen
                                    ? 'Sembunyikan sidebar'
                                    : 'Tampilkan sidebar'
                            }
                            aria-expanded={sidebarOpen}
                            title={
                                sidebarOpen
                                    ? 'Sembunyikan sidebar'
                                    : 'Tampilkan sidebar'
                            }
                            onClick={() => setSidebarOpen((open) => !open)}
                        >
                            {sidebarOpen ? (
                                <PanelLeftClose size={19} strokeWidth={2} />
                            ) : (
                                <PanelLeftOpen size={19} strokeWidth={2} />
                            )}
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
