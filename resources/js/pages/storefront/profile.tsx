import { Form, Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import InputError from '@/components/input-error';
import { CustomerPageHeader } from '@/components/storefront/customer-page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { logout } from '@/routes';
import { update } from '@/routes/profile';
import { send } from '@/routes/verification';
import type { User } from '@/types';
import '../../../css/ola-toast.css';
import '../../../css/ola-shop.css';
import '../../../css/ola-profile.css';

export default function Profile({
    memberSince,
    photoUrl,
    mustVerifyEmail,
    status,
}: {
    memberSince: string | null;
    photoUrl: string | null;
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const {
        auth: { user },
    } = usePage<{ auth: { user: User & { phone: string | null } } }>().props;
    const [preview, setPreview] = useState<string | null>(null);

    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview);
        },
        [preview],
    );

    return (
        <div className="ola-toast ola-cart ola-profile" lang="id">
            <Head title="Profile" />
            <CustomerPageHeader
                title="Profile"
                label="Akun user"
                name={user.name}
                onProfile
            />
            <main className="ola-cart-container ola-cart-main">
                <div className="ola-cart-intro">
                    <div>
                        <p className="ola-eyebrow">Data dirimu</p>
                        <h1 className="ola-display">Profile User.</h1>
                        <p>
                            Pastikan data kontakmu selalu tepat agar pesanan
                            sampai tanpa hambatan.
                        </p>
                    </div>
                    <div className="ola-cart-count ola-profile-id">
                        <strong>{user.id}</strong>
                        <span>ID pengguna</span>
                    </div>
                </div>
                <Form
                    {...update.form()}
                    className="ola-profile-card"
                    resetOnSuccess={['photo']}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setPreview(null)}
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="ola-profile-identity">
                                <div
                                    className={
                                        preview || photoUrl
                                            ? 'ola-profile-avatar ola-profile-avatar--custom'
                                            : 'ola-profile-avatar'
                                    }
                                >
                                    <img
                                        src={
                                            preview ??
                                            photoUrl ??
                                            '/ola-toast/profile-avatar.svg'
                                        }
                                        alt=""
                                    />
                                </div>
                                <div>
                                    <h2>{user.name}</h2>
                                    {memberSince && (
                                        <p>
                                            Member Ola Toast sejak {memberSince}
                                        </p>
                                    )}
                                </div>
                                <div className="ola-profile-upload">
                                    <Label className="ola-profile-photo-button">
                                        <input
                                            name="photo"
                                            className="sr-only"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            disabled={processing}
                                            aria-describedby={
                                                errors.photo
                                                    ? 'profile-photo-error'
                                                    : undefined
                                            }
                                            onChange={(event) => {
                                                const file =
                                                    event.currentTarget
                                                        .files?.[0];
                                                setPreview(
                                                    file
                                                        ? URL.createObjectURL(
                                                              file,
                                                          )
                                                        : null,
                                                );
                                            }}
                                        />
                                        Ubah foto
                                    </Label>
                                    <InputError
                                        id="profile-photo-error"
                                        message={errors.photo}
                                    />
                                </div>
                            </div>
                            <div className="ola-profile-fields">
                                <div>
                                    <Label htmlFor="profile-name">
                                        Nama lengkap
                                    </Label>
                                    <Input
                                        id="profile-name"
                                        name="name"
                                        autoComplete="name"
                                        required
                                        maxLength={255}
                                        defaultValue={user.name}
                                        aria-invalid={!!errors.name}
                                        aria-describedby={
                                            errors.name
                                                ? 'profile-name-error'
                                                : undefined
                                        }
                                    />
                                    <InputError
                                        id="profile-name-error"
                                        message={errors.name}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="profile-email">Email</Label>
                                    <Input
                                        id="profile-email"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        maxLength={255}
                                        defaultValue={user.email}
                                        aria-invalid={!!errors.email}
                                        aria-describedby={
                                            errors.email
                                                ? 'profile-email-error'
                                                : undefined
                                        }
                                    />
                                    <InputError
                                        id="profile-email-error"
                                        message={errors.email}
                                    />
                                </div>
                                <div className="ola-profile-wide">
                                    <Label htmlFor="profile-phone">
                                        Nomor WhatsApp
                                    </Label>
                                    <Input
                                        id="profile-phone"
                                        name="phone"
                                        type="tel"
                                        inputMode="tel"
                                        autoComplete="tel"
                                        maxLength={32}
                                        defaultValue={user.phone ?? ''}
                                        aria-invalid={!!errors.phone}
                                        aria-describedby={
                                            errors.phone
                                                ? 'profile-phone-error'
                                                : undefined
                                        }
                                    />
                                    <InputError
                                        id="profile-phone-error"
                                        message={errors.phone}
                                    />
                                </div>
                                {mustVerifyEmail && !user.email_verified_at && (
                                    <div className="ola-profile-verification ola-profile-wide">
                                        {status === 'verification-link-sent' ? (
                                            <p role="status">
                                                Tautan verifikasi sudah dikirim.
                                            </p>
                                        ) : (
                                            <p>
                                                Email belum diverifikasi.{' '}
                                                <Link
                                                    as="button"
                                                    type="button"
                                                    href={send()}
                                                >
                                                    Kirim tautan verifikasi
                                                </Link>
                                            </p>
                                        )}
                                    </div>
                                )}
                                <div className="ola-profile-wide ola-profile-save">
                                    <Button
                                        type="submit"
                                        className="ola-button"
                                        disabled={processing}
                                    >
                                        Simpan perubahan
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </Form>
                <section
                    className="ola-profile-security"
                    aria-labelledby="profile-security-title"
                >
                    <div>
                        <p className="ola-eyebrow">Keamanan akun</p>
                        <h2 id="profile-security-title">Keluar dari akun</h2>
                        <p>Kamu perlu masuk kembali untuk melihat pesananmu.</p>
                    </div>
                    <Form {...logout.form()}>
                        {({ processing }) => (
                            <Button
                                type="submit"
                                className="ola-profile-logout"
                                disabled={processing}
                            >
                                Keluar
                            </Button>
                        )}
                    </Form>
                </section>
            </main>
        </div>
    );
}
