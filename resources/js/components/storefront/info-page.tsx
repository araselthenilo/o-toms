import type { ReactNode } from 'react';
import { shop } from '@/routes/otoms';
import { ActionLink } from './action-link';
import { SectionHeading } from './section-heading';
import '../../../css/ola-info.css';

export function InfoPageHero({
    label,
    title,
    description,
}: {
    label: string;
    title: ReactNode;
    description: string;
}) {
    return (
        <section
            className="ola-hero-border ola-info-hero"
            aria-labelledby="ola-info-title"
        >
            <div>
                <div>
                    <p className="ola-eyebrow">{label}</p>
                    <h1 id="ola-info-title" className="ola-display">
                        {title}
                    </h1>
                </div>
                <p>{description}</p>
            </div>
        </section>
    );
}

export function InfoPageBanner({
    label,
    title,
    description,
    action,
    arrow,
}: {
    label: string;
    title: ReactNode;
    description: string;
    action: string;
    arrow: 'checkout-arrow' | 'products-arrow';
}) {
    return (
        <section
            className="ola-container ola-info-banner"
            aria-labelledby="ola-info-banner-title"
        >
            <SectionHeading
                id="ola-info-banner-title"
                label={label}
                title={title}
            />
            <p>{description}</p>
            <ActionLink href={shop.url()} arrow={arrow}>
                {action}
            </ActionLink>
        </section>
    );
}
