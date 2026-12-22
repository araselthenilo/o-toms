import { Form } from '@inertiajs/react';
import {
    CustomerAuthActions,
    CustomerAuthCard,
} from '@/components/storefront/customer-auth-card';
import { CustomerAuthField } from '@/components/storefront/customer-auth-field';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
    googleEnabled: boolean;
};

export default function CustomerRegister({
    passwordRules,
    googleEnabled,
}: Props) {
    const minimum = /minlength:\s*(\d+)/.exec(passwordRules)?.[1] ?? '8';

    return (
        <CustomerAuthCard title="Daftar akun baru" mode="register">
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                className="ola-sign-in-form"
            >
                {({ processing, errors }) => (
                    <>
                        <CustomerAuthField
                            id="customer-name"
                            label="Nama lengkap"
                            placeholder="Nama lengkap kamu"
                            name="name"
                            autoComplete="name"
                            required
                            maxLength={255}
                            error={errors.name}
                        />
                        <CustomerAuthField
                            id="customer-email"
                            label="Email"
                            placeholder="nama@email.com"
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            maxLength={255}
                            error={errors.email}
                        />
                        <CustomerAuthField
                            id="customer-password"
                            label="Buat password"
                            placeholder="Buat password baru"
                            hint={`Minimal ${minimum} karakter. Gunakan huruf besar, huruf kecil, dan angka.`}
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            passwordrules={passwordRules}
                            required
                            error={errors.password}
                        />
                        <CustomerAuthField
                            id="customer-password-confirmation"
                            label="Konfirmasi password"
                            placeholder="Ulangi password baru"
                            name="password_confirmation"
                            type="password"
                            autoComplete="new-password"
                            required
                            error={errors.password_confirmation}
                        />
                        <CustomerAuthActions
                            mode="register"
                            processing={processing}
                            googleEnabled={googleEnabled}
                            switchHref={login.url()}
                        />
                    </>
                )}
            </Form>
        </CustomerAuthCard>
    );
}
