import type { ReactNode } from 'react';

type Props = {
    id: string;
    label: string;
    title: ReactNode;
    description?: ReactNode;
};

export function SectionHeading({ id, label, title, description }: Props) {
    return (
        <div className="ola-section-heading">
            <div>
                <p className="ola-eyebrow">{label}</p>
                <h2 id={id} className="ola-display">
                    {title}
                </h2>
            </div>
            {description && <p className="ola-section-intro">{description}</p>}
        </div>
    );
}
