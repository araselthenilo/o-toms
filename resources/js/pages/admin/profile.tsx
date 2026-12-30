import { Form, Head, Link, usePage } from '@inertiajs/react';
import { LogOut, Save } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import InputError from '@/components/input-error';
import { AdminLayout } from '@/layouts/admin-layout';
import { logout } from '@/routes';
import { send } from '@/routes/verification';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth & { user: Auth['user'] & { phone?: string | null } };
};

export default function AdminProfile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const { auth } = usePage<PageProps>().props;

    return (
        <AdminLayout active="profile" title="Profil Admin">
            <Head title="Profil Admin — Ola Toast" />

            <section className="ola-admin-hero" aria-labelledby="profile-title">
                <div>
                    <p className="ola-admin-eyebrow">Akun staf</p>
                    <h1 id="profile-title" className="ola-admin-title">
                        Profil Admin
                    </h1>
                    <p className="ola-admin-subtitle">
                        Perbarui informasi nama, email, dan nomor kontak akun
                        admin Anda.
                    </p>
                </div>
            </section>

            <section className="ola-admin-panel">
                <div className="ola-admin-panel-header">
                    <div>
                        <h2 className="ola-admin-panel-title">
                            Informasi Akun
                        </h2>
                        <p className="ola-admin-panel-meta">
                            {auth.user.name} · {auth.user.email}
                        </p>
                    </div>
                </div>

                <div style={{ padding: '26px' }}>
                    <Form
                        {...ProfileController.update.form()}
                        options={{ preserveScroll: true }}
                        className="flex flex-col gap-5"
                        style={{ maxWidth: 560 }}
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="ola-admin-field">
                                    <label htmlFor="admin-name">
                                        Nama Lengkap
                                    </label>
                                    <input
                                        id="admin-name"
                                        type="text"
                                        name="name"
                                        className="ola-admin-input"
                                        defaultValue={auth.user.name}
                                        required
                                        autoComplete="name"
                                    />
                                    <InputError
                                        className="ola-admin-error"
                                        message={errors.name}
                                    />
                                </div>

                                <div className="ola-admin-field">
                                    <label htmlFor="admin-email">Email</label>
                                    <input
                                        id="admin-email"
                                        type="email"
                                        name="email"
                                        className="ola-admin-input"
                                        defaultValue={auth.user.email}
                                        required
                                        autoComplete="username"
                                    />
                                    <InputError
                                        className="ola-admin-error"
                                        message={errors.email}
                                    />
                                </div>

                                <div className="ola-admin-field">
                                    <label htmlFor="admin-phone">
                                        Nomor HP / WhatsApp (opsional)
                                    </label>
                                    <input
                                        id="admin-phone"
                                        type="tel"
                                        inputMode="tel"
                                        name="phone"
                                        className="ola-admin-input"
                                        defaultValue={auth.user.phone ?? ''}
                                        autoComplete="tel"
                                    />
                                    <InputError
                                        className="ola-admin-error"
                                        message={errors.phone}
                                    />
                                </div>

                                {mustVerifyEmail &&
                                    auth.user.email_verified_at === null && (
                                        <div
                                            style={{
                                                padding: '12px 14px',
                                                borderRadius: 12,
                                                background: 'var(--ola-soft)',
                                                fontSize: 13.5,
                                            }}
                                        >
                                            Email Anda belum terverifikasi.{' '}
                                            <Link
                                                href={send()}
                                                as="button"
                                                style={{
                                                    fontWeight: 700,
                                                    color: 'var(--ola-red)',
                                                    textDecoration: 'underline',
                                                }}
                                            >
                                                Kirim ulang tautan verifikasi
                                            </Link>
                                            {status ===
                                                'verification-link-sent' && (
                                                <p
                                                    style={{
                                                        marginTop: 6,
                                                        fontWeight: 700,
                                                        color: '#255723',
                                                    }}
                                                >
                                                    Tautan verifikasi baru telah
                                                    dikirim ke email Anda.
                                                </p>
                                            )}
                                        </div>
                                    )}

                                <div>
                                    <button
                                        type="submit"
                                        className="ola-admin-btn-primary"
                                        disabled={processing}
                                        data-test="update-profile-button"
                                    >
                                        <Save size={16} />
                                        <span>
                                            {processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Perubahan'}
                                        </span>
                                    </button>
                                </div>
                            </>
                        )}
                    </Form>
                </div>
            </section>

            <section className="ola-admin-panel">
                <div
                    className="ola-admin-panel-header"
                    style={{ borderBottom: 'none' }}
                >
                    <div>
                        <h2
                            className="ola-admin-panel-title"
                            style={{ fontSize: 24 }}
                        >
                            Keluar dari Akun
                        </h2>
                        <p className="ola-admin-panel-meta">
                            Akhiri sesi admin saat ini dengan aman.
                        </p>
                    </div>
                    <Form {...logout.form()}>
                        {({ processing }) => (
                            <button
                                type="submit"
                                className="ola-admin-btn-outline"
                                style={{
                                    borderColor: 'var(--ola-red)',
                                    color: 'var(--ola-red)',
                                }}
                                disabled={processing}
                            >
                                <LogOut size={16} />
                                <span>Keluar</span>
                            </button>
                        )}
                    </Form>
                </div>
            </section>
        </AdminLayout>
    );
}
