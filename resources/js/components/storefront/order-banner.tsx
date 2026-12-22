import { ActionLink } from './action-link';

export function OrderBanner({ shopHref }: { shopHref: string }) {
    return (
        <section
            className="ola-container ola-order-banner"
            aria-labelledby="ola-order-banner-title"
        >
            <div className="ola-order-banner-panel">
                <div>
                    <h2 id="ola-order-banner-title" className="ola-display">
                        Sudah siap
                        <br />
                        jatuh hati?
                    </h2>
                    <p>
                        Temukan rasa favoritmu. Biar Ola Toast yang
                        menghangatkan harimu.
                    </p>
                    <ActionLink href={shopHref} arrow="next">
                        Pilih toast sekarang
                    </ActionLink>
                </div>
                <img
                    src="/ola-toast/strawberry-toast.png"
                    alt="Roti bakar dengan krim dan buah stroberi"
                    width="330"
                    height="316"
                    loading="lazy"
                />
            </div>
        </section>
    );
}
