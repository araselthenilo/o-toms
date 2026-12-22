import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

type Props = {
    href: string;
    children: ReactNode;
    className?: string;
    arrow?: 'button-arrow' | 'next' | 'products-arrow' | 'checkout-arrow';
    onClick?: () => void;
};

export function ActionLink({
    href,
    children,
    className = '',
    arrow,
    onClick,
}: Props) {
    return (
        <Button asChild className={'ola-button ' + className}>
            <a href={href} onClick={onClick}>
                {children}
                {arrow && <img src={'/ola-toast/' + arrow + '.svg'} alt="" />}
            </a>
        </Button>
    );
}
