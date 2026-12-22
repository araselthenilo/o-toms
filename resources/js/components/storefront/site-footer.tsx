import { about, services } from '@/routes';
import { shop } from '@/routes/otoms';
import { SectionHeading } from './section-heading';

export function SiteFooter({ ordersHref }: { ordersHref: string }) {
    return (
        <footer
            id="kontak"
            className="ola-site-footer"
            aria-labelledby="ola-contact-title"
        >
            <div className="ola-container">
                <div className="ola-contact-grid">
                    <section>
                        <SectionHeading
                            id="ola-contact-title"
                            label="05 / Kontak person"
                            title={
                                <>
                                    Yuk, bikin hari
                                    <br />
                                    lebih hangat.
                                </>
                            }
                        />
                        <p className="ola-contact-intro">
                            Pesan toast, tanya menu, atau rencanakan acara.
                            <br />
                            Tim Ola Toast siap menyambut ceritamu.
                        </p>
                    </section>
                    <address className="ola-contact-card">
                        <p className="ola-eyebrow">Kontak person</p>
                        <p className="ola-contact-name">
                            Tim layanan Ola Toast
                        </p>
                        <dl>
                            <dt>WhatsApp pesanan</dt>
                            <dd className="ola-contact-phone">
                                +62 8xx-xxxx-xxxx
                            </dd>
                            <dt>Email</dt>
                            <dd>halo@olatoast.example</dd>
                        </dl>
                        <p className="ola-contact-note">
                            Kontak contoh · ganti dengan kontak resmi
                        </p>
                    </address>
                </div>
                <div className="ola-footer-links">
                    <div>
                        <h3>Jelajahi</h3>
                        <a href="/">Home</a>
                        <a href={shop.url()}>Produk</a>
                        <a href={about.url()}>Tentang Kami</a>
                    </div>
                    <div>
                        <h3>Bantuan</h3>
                        <a href={services.url()}>Layanan</a>
                        <a href={ordersHref}>My Order</a>
                        <a href="#kontak">Contact</a>
                    </div>
                    <div>
                        <h3>Informasi</h3>
                        <span>Kebijakan privasi</span>
                        <span>Syarat &amp; ketentuan</span>
                        <a href={services.url()}>Panduan pemesanan</a>
                    </div>
                    <div>
                        <h3>Tetap dekat</h3>
                        <span>A little toast. A lot of joy.</span>
                        <span>Hangat rotinya, hangat harimu.</span>
                    </div>
                </div>
                <div className="ola-footer-brand">
                    <a
                        href="/"
                        className="ola-wordmark"
                        aria-label="Ola Toast, halaman utama"
                    >
                        ola toast.
                    </a>
                    <p>Dibuat dengan hati. Dinikmati tanpa terburu-buru.</p>
                </div>
                <div className="ola-footer-bottom">
                    <span>© 2026 Ola Toast. Semua hak dilindungi.</span>
                    <a href="#top">Kembali ke atas ↑</a>
                </div>
            </div>
        </footer>
    );
}
