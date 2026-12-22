import { ActionLink } from './action-link';

export function HeroSection() {
    return (
        <section className="ola-hero" aria-labelledby="ola-hero-title">
            <div className="ola-hero-border">
                <div className="ola-hero-panel">
                    <div>
                        <p className="ola-eyebrow">
                            A little toast. A lot of joy.
                        </p>
                        <h1 id="ola-hero-title" className="ola-display">
                            Hari baru,
                            <br />
                            <span>toast dulu.</span>
                        </h1>
                        <p className="ola-hero-description">
                            Renyah di luar, lembut di dalam.
                            <br />
                            Roti bakar hangat untuk setiap cerita harimu.
                        </p>
                        <ActionLink
                            href="#produk"
                            arrow="button-arrow"
                            className="ola-hero-action"
                        >
                            Temukan favoritmu
                        </ActionLink>
                        <p className="ola-hero-detail">
                            Dipanggang hangat · Topping pilihan
                        </p>
                    </div>
                    <figure className="ola-hero-photo">
                        <img
                            src="/ola-toast/honey-butter-toast.png"
                            alt="Roti bakar madu dan mentega di atas piring"
                            width="576"
                            height="504"
                            fetchPriority="high"
                        />
                        <figcaption>
                            fresh &amp;
                            <br />
                            toasty!
                        </figcaption>
                    </figure>
                </div>
            </div>
            <p className="ola-hero-ribbon">
                Hangat rotinya ✦ Hangat harimu ✦ Dibuat dengan hati ✦ Hangat
                rotinya ✦ Hangat harimu
            </p>
        </section>
    );
}
