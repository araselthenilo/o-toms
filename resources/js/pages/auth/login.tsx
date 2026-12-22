import { Form, Head, Link } from '@inertiajs/react';
import { ArrowLeft, LogIn } from 'lucide-react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import { store } from '@/routes/login';
import { request } from '@/routes/password';
import '../../../css/ola-admin.css';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    return (
        <div className="ola-admin-auth" lang="id">
            <Head title="Masuk Admin / Staf — Ola Toast" />

            <div className="ola-admin-auth-card">
                <div className="ola-admin-auth-header">
                    <p className="ola-admin-eyebrow">Ola Toast · Panel Staf</p>
                    <h1
                        className="ola-admin-title"
                        style={{ fontSize: 40, marginTop: 6 }}
                    >
                        Masuk Admin
                    </h1>
                    <p
                        style={{
                            marginTop: 8,
                            fontSize: 14.5,
                            color: 'var(--ola-muted)',
                        }}
                    >
                        Gunakan akun admin atau kasir untuk mengelola stok,
                        pesanan, dan pembayaran.
                    </p>
                </div>

                {status && (
                    <div className="ola-admin-auth-status" role="status">
                        {status}
                    </div>
                )}

                <PasskeyVerify />

                <Form
                    {...store.form()}
                    resetOnSuccess={['password']}
                    className="flex flex-col gap-4"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="ola-admin-field">
                                <label htmlFor="staff-email">Email</label>
                                <input
                                    id="staff-email"
                                    type="email"
                                    name="email"
                                    className="ola-admin-input"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="email"
                                    placeholder="admin@olatoast.test"
                                />
                                <InputError
                                    className="ola-admin-error"
                                    message={errors.email}
                                />
                            </div>

                            <div className="ola-admin-field">
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}
                                >
                                    <label htmlFor="staff-password">
                                        Password
                                    </label>
                                    {canResetPassword && (
                                        <Link
                                            href={request()}
                                            tabIndex={5}
                                            style={{
                                                fontSize: 12.5,
                                                fontWeight: 700,
                                                color: 'var(--ola-red)',
                                            }}
                                        >
                                            Lupa password?
                                        </Link>
                                    )}
                                </div>
                                <input
                                    id="staff-password"
                                    type="password"
                                    name="password"
                                    className="ola-admin-input"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                />
                                <InputError
                                    className="ola-admin-error"
                                    message={errors.password}
                                />
                            </div>

                            <label
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    fontSize: 13.5,
                                    fontWeight: 600,
                                    color: 'var(--ola-brown)',
                                }}
                            >
                                <input
                                    id="remember"
                                    type="checkbox"
                                    name="remember"
                                    tabIndex={3}
                                />
                                Ingat saya
                            </label>

                            <button
                                type="submit"
                                className="ola-admin-btn-primary"
                                style={{ width: '100%', marginTop: 6 }}
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                <LogIn size={17} />
                                <span>
                                    {processing
                                        ? 'Memproses...'
                                        : 'Masuk ke Panel Admin'}
                                </span>
                            </button>
                        </>
                    )}
                </Form>

                <div
                    style={{
                        marginTop: 22,
                        paddingTop: 18,
                        borderTop: '1.5px solid var(--ola-border)',
                        display: 'flex',
                        justifyContent: 'center',
                    }}
                >
                    <Link
                        href="/login"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: 'var(--ola-muted)',
                        }}
                    >
                        <ArrowLeft size={15} />
                        <span>Kembali ke login pelanggan</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
