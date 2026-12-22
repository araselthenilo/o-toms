import { SectionHeading } from './section-heading';

const reviews = [
    {
        name: 'Nadia',
        detail: 'Pencinta rasa klasik',
        quote: 'Butter dan madunya pas banget. Rotinya tebal, tapi tetap lembut sampai gigitan terakhir.',
        highlighted: true,
    },
    {
        name: 'Raka',
        detail: 'Tim manis',
        quote: 'Tim cokelat wajib coba yang Choco Crunch. Ada renyahnya, ada lumernya. Komplet!',
    },
    {
        name: 'Alya',
        detail: 'Tim gurih',
        quote: 'Cheese Melt cocok buat teman kerja sore. Gurihnya bikin jeda sebentar jadi lebih nikmat.',
    },
    {
        name: 'Dimas',
        detail: 'Suka eksplor rasa',
        quote: 'Paling suka bisa pilih topping sendiri. Jadi bisa punya kombinasi favorit versi aku.',
        highlighted: true,
    },
    {
        name: 'Salsa',
        detail: 'Penikmat kopi & toast',
        quote: 'Kemasan rapi, rotinya enak dinikmati bareng kopi. Pas buat momen santai di rumah.',
    },
    {
        name: 'Fajar',
        detail: 'Teman berbagi cerita',
        quote: 'Satu kotak buat dibagi, tapi rasanya pengin disimpan sendiri. Favorit baru buat kumpul!',
    },
];

type Review = (typeof reviews)[number];

export function ReviewCard({ name, detail, quote, highlighted }: Review) {
    return (
        <figure
            className={
                highlighted ? 'ola-review ola-review-highlight' : 'ola-review'
            }
        >
            <p className="ola-review-rating" aria-label="5 dari 5 bintang">
                ★★★★★
            </p>
            <blockquote>“{quote}”</blockquote>
            <figcaption>
                <strong>{name}</strong>
                <span>{detail}</span>
            </figcaption>
        </figure>
    );
}

export function ReviewSection() {
    return (
        <section
            className="ola-container ola-reviews"
            aria-labelledby="ola-review-title"
        >
            <SectionHeading
                id="ola-review-title"
                label="04 / Testimoni produk"
                title={
                    <>
                        Kata mereka,
                        <br />
                        tentang rasa.
                    </>
                }
                description={
                    <>
                        Cerita kecil setelah gigitan pertama.
                        <br />
                        Contoh testimoni untuk pratinjau desain.
                    </>
                }
            />
            <div className="ola-reviews-grid">
                {reviews.map((review) => (
                    <ReviewCard key={review.name} {...review} />
                ))}
            </div>
        </section>
    );
}
