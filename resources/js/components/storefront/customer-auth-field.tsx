import type { ComponentProps } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = ComponentProps<typeof Input> & {
    id: string;
    label: string;
    error?: string;
    hint?: string;
};

export function CustomerAuthField({
    id,
    label,
    error,
    hint,
    type,
    ...input
}: Props) {
    const [visible, setVisible] = useState(false);
    const errorId = id + '-error';
    const hintId = id + '-hint';
    const password = type === 'password';

    return (
        <div className="ola-sign-in-field">
            <Label htmlFor={id}>{label}</Label>
            <div className="ola-auth-input">
                <Input
                    {...input}
                    id={id}
                    type={password && visible ? 'text' : type}
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                        [hint && hintId, error && errorId]
                            .filter(Boolean)
                            .join(' ') || undefined
                    }
                />
                {password && (
                    <button
                        type="button"
                        aria-label={
                            visible
                                ? 'Sembunyikan password'
                                : 'Tampilkan password'
                        }
                        onClick={() => setVisible(!visible)}
                    >
                        <img src="/ola-toast/auth-eye.svg" alt="" />
                    </button>
                )}
            </div>
            {hint && (
                <p id={hintId} className="ola-auth-hint">
                    {hint}
                </p>
            )}
            <InputError id={errorId} message={error} role="alert" />
        </div>
    );
}
