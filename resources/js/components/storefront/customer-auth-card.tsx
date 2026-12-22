import { Head, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { home } from '@/routes';
import { start } from '@/routes/customer/google';
import '../../../css/ola-toast.css';
import '../../../css/ola-auth.css';

type Mode = 'login' | 'register';

export function CustomerAuthCard({
    children,
    title,
    mode,
    status,
}: {
    children: ReactNode;
    title: string;
    mode: Mode;
    status?: string;
}) {
    const signingIn = mode === 'login';

    return (
        <div className={'ola-toast ola-auth ola-auth--' + mode} lang="id">
            <Head title={title} />
            <header className="ola-auth-header ola-auth-container">
                <div>
                    <Link
                        href={home()}
                        className="ola-wordmark"
                        aria-label="Ola Toast, halaman utama"
                    >
                        ola toast.
                    </Link>
                    <p className="ola-auth-tagline">
                        A little toast. A lot of joy.
                    </p>
                </div>
                <Link href={home()} className="ola-auth-back">
                    ← <span>Kembali ke beranda</span>
                </Link>
            </header>
            <main className="ola-auth-main ola-auth-container">
                <figure className="ola-auth-visual">
                    <div>
                        <img
                            src="/ola-toast/auth-honey-toast.png"
                            alt="Honey Butter Toast dengan stroberi"
                        />
                        <div className="ola-auth-visual-title">
                            <p className="ola-auth-tagline">
                                Fresh from our kitchen
                            </p>
                            <p className="ola-display">
                                Hari baru,
                                <br />
                                toast dulu.
                            </p>
                        </div>
                        <span className="ola-auth-sticker">
                            dibuat dengan
                            <br />
                            <strong>sepenuh hati</strong>
                        </span>
                        <figcaption>Hangat rotinya, hangat harimu.</figcaption>
                    </div>
                </figure>
                <section
                    className="ola-auth-panel"
                    aria-labelledby="customer-auth-title"
                >
                    <p className="ola-eyebrow">
                        {signingIn
                            ? 'Welcome back, toast lovers'
                            : 'Join the toast club'}
                    </p>
                    <h1 className="ola-display" id="customer-auth-title">
                        {title}
                    </h1>
                    <p className="ola-auth-intro">
                        {signingIn
                            ? 'Masuk dulu, yang hangat-hangat sudah menunggu.'
                            : 'Buat akunmu, mulai hari dengan yang hangat.'}
                    </p>
                    {status && (
                        <p className="ola-auth-status" role="status">
                            {status}
                        </p>
                    )}
                    {children}
                </section>
            </main>
            <footer className="ola-auth-footer ola-auth-container">
                <span>© 2026 Ola Toast. Dibuat hangat, dinikmati dekat.</span>
                <span>
                    Kebijakan privasi <span aria-hidden="true">·</span> Syarat
                    &amp; ketentuan
                </span>
            </footer>
        </div>
    );
}

export function CustomerAuthActions({
    mode,
    processing,
    googleEnabled,
    switchHref,
}: {
    mode: Mode;
    processing: boolean;
    googleEnabled?: boolean;
    switchHref?: string;
}) {
    const signingIn = mode === 'login';
    const submitLabel = signingIn ? 'Masuk' : 'Buat akun';
    const busyLabel = signingIn ? 'Sedang masuk…' : 'Membuat akun…';

    return (
        <>
            <div className="ola-auth-social">
                <div>
                    {googleEnabled ? (
                        <a
                            href={start.url()}
                            aria-label="Lanjutkan dengan Google"
                        >
                            <img src="/ola-toast/auth-google.svg" alt="" />
                        </a>
                    ) : (
                        <button
                            type="button"
                            disabled
                            aria-label="Google belum tersedia"
                        >
                            <img src="/ola-toast/auth-google.svg" alt="" />
                        </button>
                    )}
                    <button
                        type="button"
                        disabled
                        aria-label="Facebook belum tersedia"
                    >
                        <img src="/ola-toast/auth-facebook.svg" alt="" />
                    </button>
                    <button
                        type="button"
                        disabled
                        aria-label="Apple belum tersedia"
                    >
                        <img src="/ola-toast/auth-apple.svg" alt="" />
                    </button>
                </div>
                <p>
                    {signingIn ? 'atau masuk' : 'atau daftar'} dengan akun
                    favoritmu
                </p>
            </div>
            <div className="ola-auth-actions">
                {switchHref && (
                    <Link href={switchHref} className="ola-auth-switch">
                        {signingIn ? 'Daftar' : 'Masuk'}
                    </Link>
                )}
                <Button
                    type="submit"
                    className="ola-button ola-auth-submit"
                    disabled={processing}
                >
                    {processing ? busyLabel : submitLabel}
                    <img src="/ola-toast/auth-arrow.svg" alt="" />
                </Button>
            </div>
        </>
    );
}
