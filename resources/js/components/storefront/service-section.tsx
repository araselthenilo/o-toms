import { SectionHeading } from './section-heading';

const services = [
    [
        'Produk Berkualitas',
        'Roti lembut dengan topping pilihan, dipanggang untuk menghadirkan rasa yang akrab.',
        'Kami memilih roti bertekstur lembut dan topping berkualitas agar setiap gigitan terasa hangat, segar, dan berkesan.',
    ],
    [
        'Custom Topping',
        'Suka lebih manis atau lebih gurih? Pilih kombinasi topping sesuai seleramu.',
        'Atur rasa sesuai seleramu. Tambah topping favorit, kurangi manis, atau kombinasikan isian untuk toast yang benar-benar personal.',
    ],
    [
        'Siap Antar',
        'Nikmati favoritmu tanpa beranjak. Tanyakan jangkauan pengantaran ke tim kami.',
        'Dari sarapan di rumah sampai jeda di kantor, pesananmu kami siapkan hangat dan antar dengan kemasan yang tetap rapi.',
    ],
    [
        'Garansi On Time',
        'Sampaikan waktu kebutuhanmu. Jadwal pesanan dikonfirmasi bersama tim.',
        'Kami menghargai waktumu. Setiap pesanan diproses dengan alur yang terukur agar tiba sesuai jadwal yang telah disepakati.',
    ],
] as const;

export function ServiceSection({ detailed = false }: { detailed?: boolean }) {
    const photo = (
        <img
            src="/ola-toast/delivery-toast.png"
            alt="Roti bakar siap diantar di dalam kemasan Ola Toast"
            width="470"
            height={detailed ? 570 : 490}
            loading="lazy"
        />
    );

    return (
        <section
            id="layanan"
            className="ola-services"
            aria-labelledby="ola-services-title"
        >
            <div className="ola-container">
                <SectionHeading
                    id="ola-services-title"
                    label="03 / Pelayanan kami"
                    title={
                        <>
                            Kecil rotinya{detailed ? ',' : '.'}
                            <br />
                            Besar perhatiannya.
                        </>
                    }
                    description={
                        detailed ? (
                            'Setiap detail kami jaga—mulai dari bahan, pilihan rasa, proses pengantaran, sampai ketepatan waktunya.'
                        ) : (
                            <>
                                Bukan cuma soal rasa.
                                <br />
                                Kami juga peduli caramu menikmatinya.
                            </>
                        )
                    }
                />
                <div className="ola-services-grid">
                    {detailed ? (
                        <figure className="ola-info-service-photo">
                            {photo}
                            <figcaption>
                                siap
                                <br />
                                untukmu!
                            </figcaption>
                        </figure>
                    ) : (
                        photo
                    )}
                    <ol>
                        {services.map(
                            ([title, summary, description], index) => (
                                <li key={title}>
                                    <span className="ola-display">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <h3>{title}</h3>
                                    <p>{detailed ? description : summary}</p>
                                </li>
                            ),
                        )}
                    </ol>
                </div>
                {!detailed && (
                    <p className="ola-services-detail">
                        Dari dapur kami, untuk cerita hangatmu.
                    </p>
                )}
            </div>
        </section>
    );
}
