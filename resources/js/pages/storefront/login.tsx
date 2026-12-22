import { Form, Link } from '@inertiajs/react';
import {
    CustomerAuthActions,
    CustomerAuthCard,
} from '@/components/storefront/customer-auth-card';
import { CustomerAuthField } from '@/components/storefront/customer-auth-field';
import { register } from '@/routes';
import { store } from '@/routes/customer/login';
import { request } from '@/routes/password';
import { login as staffLogin } from '@/routes/staff';

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
    googleEnabled: boolean;
};

export default function CustomerLogin({
    status,
    canResetPassword,
    canRegister,
    googleEnabled,
}: Props) {
    return (
        <CustomerAuthCard title="Selamat datang!" mode="login" status={status}>
            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="ola-sign-in-form"
            >
                {({ processing, errors }) => (
                    <>
                        <CustomerAuthField
                            id="customer-email"
                            label="Email"
                            placeholder="nama@email.com"
                            name="email"
                            type="email"
                            autoComplete="username"
                            required
                            error={errors.email}
                        />
                        <CustomerAuthField
                            id="customer-password"
                            label="Password"
                            placeholder="••••••••"
                            name="password"
                            type="password"
                            autoComplete="current-password"
                            required
                            error={errors.password}
                        />
                        {canResetPassword && (
                            <Link href={request()} className="ola-sign-in-help">
                                Lupa password?
                            </Link>
                        )}
                        <CustomerAuthActions
                            mode="login"
                            processing={processing}
                            googleEnabled={googleEnabled}
                            switchHref={
                                canRegister ? register.url() : undefined
                            }
                        />
                        <Link href={staffLogin()} className="ola-sign-in-help">
                            Masuk sebagai staf / admin
                        </Link>
                    </>
                )}
            </Form>
        </CustomerAuthCard>
    );
}
