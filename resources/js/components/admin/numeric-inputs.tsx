import { Minus, Plus } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { formatRupiah } from '@/components/storefront/product-card';

function parseIntegerInput(raw: string): number | null {
    const digits = raw.replace(/\D/g, '');
    if (digits === '') return null;
    const parsed = Number.parseInt(digits, 10);
    return Number.isNaN(parsed) ? null : parsed;
}

export function RupiahInput({
    id,
    value,
    onChange,
    required,
    placeholder = '0',
    disabled,
    stepIncrement = 1000,
    ariaLabel,
}: {
    id?: string;
    value: string;
    onChange: (nextValue: string) => void;
    required?: boolean;
    placeholder?: string;
    disabled?: boolean;
    stepIncrement?: number;
    ariaLabel?: string;
}) {
    const parsed = parseIntegerInput(value);

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'ArrowUp') {
            event.preventDefault();
            const current = parsed ?? 0;
            onChange(String(current + stepIncrement));
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            const current = parsed ?? 0;
            onChange(String(Math.max(0, current - stepIncrement)));
        }
    }

    return (
        <div className="ola-admin-currency-field">
            <div className="ola-admin-currency-wrap">
                <span className="ola-admin-currency-prefix" aria-hidden="true">
                    Rp
                </span>
                <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    required={required}
                    disabled={disabled}
                    placeholder={placeholder}
                    aria-label={ariaLabel}
                    className="ola-admin-input ola-admin-currency-input"
                    value={value}
                    onChange={(event) => {
                        const raw = event.target.value;
                        if (raw === '') {
                            onChange('');
                            return;
                        }
                        const digits = raw.replace(/\D/g, '');
                        onChange(digits);
                    }}
                    onKeyDown={handleKeyDown}
                />
            </div>
            {parsed !== null && (
                <p className="ola-admin-currency-preview" aria-live="polite">
                    {formatRupiah(parsed)}
                </p>
            )}
        </div>
    );
}

export function QuantityStepper({
    id,
    value,
    min = 0,
    max,
    onChange,
    disabled,
    ariaLabel,
    decrementLabel,
    incrementLabel,
    compact = false,
}: {
    id?: string;
    value: number;
    min?: number;
    max?: number;
    onChange: (nextValue: number) => void;
    disabled?: boolean;
    ariaLabel: string;
    decrementLabel: string;
    incrementLabel: string;
    compact?: boolean;
}) {
    const clamp = (next: number) => {
        const lowerBounded = Math.max(min, next);
        return max !== undefined
            ? Math.min(max, lowerBounded)
            : lowerBounded;
    };

    const canDecrement = !disabled && value > min;
    const canIncrement = !disabled && (max === undefined || value < max);

    return (
        <div
            className={`ola-admin-qty-stepper${compact ? ' is-compact' : ''}`}
        >
            <button
                type="button"
                className="ola-admin-step-btn"
                aria-label={decrementLabel}
                disabled={!canDecrement}
                onClick={() => onChange(clamp(value - 1))}
            >
                <Minus size={14} />
            </button>
            <input
                id={id}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                step={1}
                disabled={disabled}
                aria-label={ariaLabel}
                className="ola-admin-step-input"
                value={value}
                onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10);
                    onChange(Number.isNaN(parsed) ? min : clamp(parsed));
                }}
            />
            <button
                type="button"
                className="ola-admin-step-btn"
                aria-label={incrementLabel}
                disabled={!canIncrement}
                onClick={() => onChange(clamp(value + 1))}
            >
                <Plus size={14} />
            </button>
        </div>
    );
}
