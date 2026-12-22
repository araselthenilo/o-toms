import { Head } from '@inertiajs/react';
import { ActionLink } from '@/components/storefront/action-link';
import {
    InfoPageBanner,
    InfoPageHero,
} from '@/components/storefront/info-page';
import { SectionHeading } from '@/components/storefront/section-heading';
import { StorefrontLayout } from '@/layouts/storefront-layout';

const locations = [
    {
        name: 'Ola Toast Kemang',
        address: 'Jl. Kemang Raya No. 18, Jakarta Selatan',
        hours: '07.00–21.00',
        label: 'Dapur pertama kami',
        photo: '/ola-toast/crafting-toast.png',
        alt: 'Pembuatan roti bakar di dapur Ola Toast',
    },
    {
        name: 'Ola Toast BSD',
        address: 'The Breeze, BSD City, Tangerang Selatan',
        hours: '08.00–22.00',
        label: 'Pickup & Delivery',
        photo: '/ola-toast/delivery-toast.png',
        alt: 'Roti bakar Ola Toast dikemas untuk diantar',
    },
];

export default function About() {
    return (
        <StorefrontLayout active="about">
            <Head title="Tentang Kami" />
            <main className="ola-info ola-info--about">
                <InfoPageHero
                    label="Cerita di balik setiap roti"
                    title="Tentang Kami"
                    description="Dari dapur kecil, untuk banyak cerita hangat."
                />
                <div className="ola-container ola-info-stories">
                    <article
                        className="ola-info-story"
                        aria-labelledby="ola-story-start"
                    >
                        <img
                            src="/ola-toast/crafting-toast.png"
                            alt="Tim Ola Toast menyiapkan roti dengan tangan"
                            width="479"
                            height="510"
                            loading="lazy"
                        />
                        <div>
                            <SectionHeading
                                id="ola-story-start"
                                label="01 / Berawal dari hal sederhana"
                                title={
                                    <>
                                        Cerita hangat
                                        <br />
                                        dari dapur kami.
                                    </>
                                }
                            />
                            <p>
                                Ola Toast lahir dari keyakinan bahwa kebahagiaan
                                tidak harus rumit. Kadang, ia hadir lewat aroma
                                roti yang baru dipanggang dan satu gigitan
                                hangat di tengah hari yang sibuk.
                            </p>
                            <p>
                                Kami mulai dari dapur kecil dengan satu tujuan:
                                membuat toast yang terasa akrab, jujur, dan
                                selalu ingin kamu nikmati lagi.
                            </p>
                        </div>
                    </article>
                    <article
                        className="ola-info-story ola-info-story--reverse"
                        aria-labelledby="ola-story-details"
                    >
                        <img
                            src="/ola-toast/honey-butter-toast.png"
                            alt="Honey Butter Toast khas Ola Toast"
                            width="479"
                            height="510"
                            loading="lazy"
                        />
                        <div>
                            <SectionHeading
                                id="ola-story-details"
                                label="02 / Dibuat dengan perhatian"
                                title={
                                    <>
                                        Setiap detail,
                                        <br />
                                        punya cerita.
                                    </>
                                }
                            />
                            <p>
                                Kami memilih bahan dengan teliti, memanggang
                                setiap roti saat dipesan, dan menyiapkan topping
                                dengan tangan. Bukan untuk membuatnya
                                berlebihan, tetapi agar setiap rasa sampai dalam
                                kondisi terbaik.
                            </p>
                            <p>
                                Bagi kami, perhatian kecil itulah yang mengubah
                                sepotong toast menjadi teman untuk sarapan, jeda
                                sore, dan obrolan panjang.
                            </p>
                        </div>
                    </article>
                </div>

                <section
                    className="ola-info-locations"
                    aria-labelledby="ola-info-locations-title"
                >
                    <div className="ola-container">
                        <SectionHeading
                            id="ola-info-locations-title"
                            label="03 / Temui kami"
                            title="Cabang Toko Ola Toast"
                            description="Datang untuk toast hangat, pulang membawa cerita yang baru."
                        />
                        <div className="ola-info-location-list">
                            {locations.map(
                                ({
                                    name,
                                    address,
                                    hours,
                                    label,
                                    photo,
                                    alt,
                                }) => (
                                    <article
                                        className="ola-info-location"
                                        key={name}
                                    >
                                        <div className="ola-info-location-image">
                                            <img
                                                src={photo}
                                                alt={alt}
                                                width="1250"
                                                height="360"
                                                loading="lazy"
                                            />
                                            <p className="ola-eyebrow">
                                                {label}
                                            </p>
                                        </div>
                                        <div className="ola-info-location-body">
                                            <div>
                                                <p className="ola-eyebrow">
                                                    Ola Toast Store
                                                </p>
                                                <h3>{name}</h3>
                                            </div>
                                            <div className="ola-info-location-details">
                                                <p>{address}</p>
                                                <p>Setiap hari · {hours}</p>
                                            </div>
                                            <ActionLink
                                                href={
                                                    'https://www.google.com/maps/search/?api=1&query=' +
                                                    encodeURIComponent(
                                                        name + ', ' + address,
                                                    )
                                                }
                                            >
                                                <span>
                                                    Lihat lokasi
                                                    <span className="sr-only">
                                                        {' '}
                                                        {name}
                                                    </span>
                                                </span>
                                                <span aria-hidden="true">
                                                    ↗
                                                </span>
                                            </ActionLink>
                                        </div>
                                    </article>
                                ),
                            )}
                        </div>
                    </div>
                </section>

                <InfoPageBanner
                    label="Sudah siap jatuh hati?"
                    title={
                        <>
                            Kenal ceritanya,
                            <br />
                            coba rotinya.
                        </>
                    }
                    description="Pilih toast favoritmu dan rasakan perhatian kecil yang kami taruh di setiap sajian."
                    action="Lihat produk kami"
                    arrow="products-arrow"
                />
            </main>
        </StorefrontLayout>
    );
}
