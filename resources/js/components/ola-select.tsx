import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import '../../css/ola-select.css';

export type OlaSelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
};

type OlaSelectProps = {
    id?: string;
    ariaLabel?: string;
    value: string;
    onValueChange: (value: string) => void;
    onOpenChange?: (open: boolean) => void;
    options: OlaSelectOption[];
    placeholder?: string;
    disabled?: boolean;
    className?: string;
};

export function OlaSelect({
    id,
    ariaLabel,
    value,
    onValueChange,
    onOpenChange,
    options,
    placeholder = 'Pilih opsi',
    disabled,
    className,
}: OlaSelectProps) {
    return (
        <SelectPrimitive.Root
            value={value}
            onValueChange={onValueChange}
            onOpenChange={onOpenChange}
            disabled={disabled}
        >
            <SelectPrimitive.Trigger
                id={id}
                aria-label={ariaLabel}
                className={
                    className
                        ? `ola-select-trigger ${className}`
                        : 'ola-select-trigger'
                }
            >
                <SelectPrimitive.Value placeholder={placeholder} />
                <SelectPrimitive.Icon asChild>
                    <ChevronDown size={16} strokeWidth={2.5} />
                </SelectPrimitive.Icon>
            </SelectPrimitive.Trigger>
            <SelectPrimitive.Portal>
                <SelectPrimitive.Content
                    className="ola-dropdown-content"
                    position="popper"
                    sideOffset={6}
                >
                    <SelectPrimitive.Viewport>
                        {options.map((option) => (
                            <SelectPrimitive.Item
                                key={option.value}
                                value={option.value}
                                disabled={option.disabled}
                                className="ola-dropdown-item"
                            >
                                <SelectPrimitive.ItemText>
                                    {option.label}
                                </SelectPrimitive.ItemText>
                                <SelectPrimitive.ItemIndicator>
                                    <Check size={15} strokeWidth={2.5} />
                                </SelectPrimitive.ItemIndicator>
                            </SelectPrimitive.Item>
                        ))}
                    </SelectPrimitive.Viewport>
                </SelectPrimitive.Content>
            </SelectPrimitive.Portal>
        </SelectPrimitive.Root>
    );
}
