import { AlertCircle, ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import { DEFAULT_HOMEPAGE_SEED } from '../../data/homepageSeed';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import {
  resolveCmsText,
  selectCuratedFeaturedProducts,
} from '../../utils/homepageVisibility';
import { tr } from '../../utils/localization';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { ProductCard } from './ProductCard';

export function FeaturedProductsSection() {
  const { locale, dir } = useLocale();
  const {
    catalogProducts,
    catalogLoading,
    catalogError,
    catalogProductsError,
    refreshCatalog,
    homepageContent,
    homepageContentExists,
    homepageContentLoading,
    homepageContentError,
    refreshHomepageContent,
  } = useStore();
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const publishedFeatured = homepageContent?.featured ?? null;
  const usingInitialDefaults =
    !publishedFeatured && !homepageContentLoading && !homepageContentError && !homepageContentExists;
  const featured = publishedFeatured ?? (usingInitialDefaults ? DEFAULT_HOMEPAGE_SEED.featured : null);

  if (publishedFeatured && !publishedFeatured.enabled) {
    return null;
  }

  // Strictly honor manual admin curation whenever homepageContent exists in Firestore.
  // Only before initial CMS setup, showcase up to 4 real active products (featured first, never demo items).
  const visibleProducts = publishedFeatured
    ? selectCuratedFeaturedProducts(publishedFeatured.productIds, catalogProducts)
    : usingInitialDefaults
      ? [...catalogProducts]
          .sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt))
          .slice(0, 4)
      : [];

  const isLoading = homepageContentLoading || catalogLoading;
  const hasLoadError = Boolean(
    homepageContentError ||
      catalogProductsError ||
      (catalogError && visibleProducts.length === 0)
  );

  const kicker = resolveCmsText(featured?.kicker, locale);
  const title = resolveCmsText(featured?.title, locale);
  const subtitle = resolveCmsText(featured?.subtitle, locale);
  const ctaLabel = resolveCmsText(featured?.ctaLabel, locale);
  const emptyMessage =
    resolveCmsText(featured?.emptyMessage, locale) ||
    tr(
      locale,
      'در حال حاضر محصولی برای نمایش در بخش آثار برگزیده انتخاب نشده است.',
      'No products are currently selected for this showcase.',
      'لم يتم اختيار أي منتجات لهذا القسم حالياً.'
    );

  return (
    <section
      id="featured-shop"
      className="border-t border-[#E0DCD3] bg-[#FAF9F6] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        {(kicker || title || subtitle || ctaLabel) && (
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading
              kicker={kicker}
              title={title}
              description={subtitle}
              tone="light"
            />
            {ctaLabel && (
              <button
                type="button"
                onClick={() => navigateTo({ page: 'shop' })}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 border border-[#141413] px-6 text-[13px] font-medium whitespace-nowrap text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#FAF9F6]"
              >
                <span>{ctaLabel}</span>
                <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {isLoading && visibleProducts.length === 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/5] animate-pulse border border-[#E0DCD3] bg-[#ECE9E2]"
              />
            ))}
          </div>
        ) : hasLoadError && visibleProducts.length === 0 ? (
          <div
            role="alert"
            className="mt-10 border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-12 text-center text-[#7A3530]"
          >
            <AlertCircle className="mx-auto h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
            <p className="mt-3 text-[15px] font-medium">
              {tr(
                locale,
                'بارگذاری بخش آثار برگزیده با خطا مواجه شد.',
                'Unable to load featured products right now.',
                'تعذر تحميل المنتجات المختارة حالياً.'
              )}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[13px] text-[#5C3A37]">
              {tr(
                locale,
                'لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
                'Please check your connection and try again.',
                'يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                void refreshHomepageContent();
                void refreshCatalog();
              }}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6]"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
            </button>
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="mt-10 border border-[#D6D1C6] bg-[#F6F5F1] px-6 py-14 text-center">
            <p className="mx-auto max-w-xl text-[15px] leading-[1.8] text-[#4F4B44]">
              {emptyMessage}
            </p>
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
