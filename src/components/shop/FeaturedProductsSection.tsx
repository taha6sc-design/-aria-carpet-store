import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { ProductCard } from './ProductCard';

export function FeaturedProductsSection() {
  const { locale, dir } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { catalogProducts, catalogLoading } = useStore();
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const featuredProducts = catalogProducts
    .filter((product) => product.featured || product.badge === 'featured')
    .slice(0, 4);

  const visibleProducts =
    featuredProducts.length > 0 ? featuredProducts : catalogProducts.slice(0, 4);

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

        {catalogLoading ? (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/5] animate-pulse border border-[#E0DCD3] bg-[#ECE9E2]"
              />
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="mt-10 border border-[#D6D1C6] bg-[#F6F5F1] px-6 py-14 text-center">
            <p className="text-[15px] text-[#4F4B44]">
              {locale === 'fa'
                ? 'در حال حاضر فرشی در فروشگاه ثبت نشده است. برای استعلام قیمت فرش دلخواه خود می‌توانید درخواست ثبت کنید.'
                : locale === 'ar'
                  ? 'لا توجد سجادات منشورة في المتجر حالياً. يمكنك إرسال طلب عرض سعر للسجادة التي تبحث عنها.'
                  : 'No carpets are published in the catalog yet. You can submit a custom quote request in the meantime.'}
            </p>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'quote' })}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center justify-center border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343]"
            >
              {st.nav.quoteLabel}
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
