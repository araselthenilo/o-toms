import { Head } from '@inertiajs/react';
import {
    InfoPageBanner,
    InfoPageHero,
} from '@/components/storefront/info-page';
import { ServiceSection } from '@/components/storefront/service-section';
import { StorefrontLayout } from '@/layouts/storefront-layout';

export default function Services() {
    return (
        <StorefrontLayout active="services">
            <Head title="Pelayanan Kami" />
            <main className="ola-info ola-info--services">
                <InfoPageHero
                    label="Hangatnya sampai ke tanganmu"
                    title={
                        <>
                            Pelayanan
                            <br />
                            Kami
                        </>
                    }
                    description="Bukan sekadar membuat toast. Kami memastikan setiap pesanan diracik dengan teliti, dikemas rapi, dan sampai tepat waktu."
                />
                <ServiceSection detailed />
                <InfoPageBanner
                    label="Siap menemani hari ini?"
                    title={
                        <>
                            Toast hangat,
                            <br />
                            tanpa ribet.
                        </>
                    }
                    description="Pilih rasa, sesuaikan topping, lalu biarkan kami menyiapkan sisanya dengan sepenuh hati."
                    action="Pilih toast sekarang"
                    arrow="checkout-arrow"
                />
            </main>
        </StorefrontLayout>
    );
}
