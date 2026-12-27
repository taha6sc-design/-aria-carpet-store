import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { productsService } from '../../services/productsService';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { ProductCard } from './ProductCard';

export function FeaturedProductsSection() {
  const { locale, dir } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const featuredProducts = productsService
    .getAllSync()
    .filter((product) => product.featured)
    .slice(0, 4);

  return (
    <section
      id="featured-shop"
      className="border-t border-[#E0DCD3] bg-[#FAF9F6] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading
            kicker={st.homeFeatured.kicker}
            title={st.homeFeatured.title}
            description={st.homeFeatured.description}
            tone="light"
          />
          <button
            type="button"
            onClick={() => navigateTo({ page: 'shop' })}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 border border-[#141413] px-6 text-[13px] font-medium whitespace-nowrap text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#FAF9F6]"
          >
            <span>{st.homeFeatured.viewAllLabel}</span>
            <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </Container>
    </section>
  );
}
