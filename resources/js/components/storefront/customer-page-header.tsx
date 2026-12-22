import { Link } from '@inertiajs/react';
import { home } from '@/routes';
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
        </header>
    );
}
