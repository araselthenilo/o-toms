import { SectionHeading } from './section-heading';

export function AboutSection() {
    return (
        <section
            id="tentang-kami"
            className="ola-container ola-about"
            aria-labelledby="ola-about-title"
        >
            <img
                src="/ola-toast/crafting-toast.png"
                alt="Ola Toast menyiapkan roti bakar di dapur"
                width="504"
                height="452"
                loading="lazy"
            />
            <div className="ola-about-story">
                <SectionHeading
                    id="ola-about-title"
                    label="01 / Tentang kami"
                    title={
                        <>
                            Cerita hangat
                            <br />
                            dari dapur kami.
                        </>
                    }
                />
                <p>
                    Bagi kami, bahagia bisa sesederhana sepotong roti bakar. Ola
                    Toast hadir untuk menemani jeda kecilmu—dari sarapan santai
                    hingga obrolan sore yang panjang.
                </p>
                <p>
                    Kami memadukan roti bertekstur lembut, topping pilihan, dan
                    sentuhan hangat di setiap sajian. Sederhana, akrab, dan
                    selalu bikin ingin kembali.
                </p>
                <p className="ola-about-detail">
                    Roti lembut &nbsp; / &nbsp; Topping melimpah &nbsp; / &nbsp;
                    Penuh kehangatan
                </p>
            </div>
        </section>
    );
}
