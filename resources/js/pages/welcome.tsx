import { Head } from '@inertiajs/react';
import { AboutSection } from '@/components/storefront/about-section';
import { HeroSection } from '@/components/storefront/hero-section';
import { OrderBanner } from '@/components/storefront/order-banner';
import { ProductCarousel } from '@/components/storefront/product-carousel';
import type { Catalog } from '@/components/storefront/catalog-product-card';
import { ReviewSection } from '@/components/storefront/review-section';
import { ServiceSection } from '@/components/storefront/service-section';
import {
    StorefrontLayout,
    useStorefrontShopHref,
} from '@/layouts/storefront-layout';

export default function Welcome(catalog: Catalog) {
    const shopHref = useStorefrontShopHref();

    return (
        <StorefrontLayout active="home">
            <Head title="Ola Toast">
                <meta
                    head-key="description"
                    name="description"
                    content="Roti bakar hangat untuk setiap cerita harimu. Temukan toast favoritmu di Ola Toast."
                />
            </Head>
            <main>
                <HeroSection />
                <AboutSection />
                <ProductCarousel {...catalog} />
                <ServiceSection />
                <ReviewSection />
                <OrderBanner shopHref={shopHref} />
            </main>
        </StorefrontLayout>
    );
}
