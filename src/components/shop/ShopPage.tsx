import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { filterAndSortProducts } from '../../services/productsService';
import type {
  DimensionCategory,
  MaterialCategory,
  ProductSortKey,
} from '../../types/commerce';
import { formatNumber, getLocalizedText } from '../../utils/format';
import { tr } from '../../utils/localization';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { ProductCard } from './ProductCard';

interface ShopPageProps {
  initialCategorySlug?: string;
}

export function ShopPage({ initialCategorySlug }: ShopPageProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const {
    catalogProducts,
    catalogCategories,
    catalogLoading,
    catalogError,
    catalogProductsError,
    catalogCategoriesError,
    refreshCatalog,
    activeCurrency,
  } = useStore();

  const hasProductsError = Boolean(
    catalogProductsError || (catalogError && catalogProducts.length === 0)
  );
  const hasCategoriesError = Boolean(catalogCategoriesError);

  const mainCategories = useMemo(
    () =>
      catalogCategories
        .filter((c) => !c.parentId)
        .sort(
          (a, b) =>
            a.sortOrder - b.sortOrder ||
            getLocalizedText(a.name, locale, a.slug).localeCompare(
              getLocalizedText(b.name, locale, b.slug),
              locale
            )
        ),
    [catalogCategories, locale]
  );

  const initialCategoryState = useMemo(() => {
    if (!initialCategorySlug) return { main: 'all', sub: 'all' };
    const matched = catalogCategories.find((c) => c.slug === initialCategorySlug);
    if (!matched) return { main: 'all', sub: 'all' };
    if (matched.parentId) {
      return { main: matched.parentId, sub: matched.id };
    }
    return { main: matched.id, sub: 'all' };
  }, [initialCategorySlug, catalogCategories]);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>(initialCategoryState.main);
  const [subcategoryId, setSubcategoryId] = useState<string>(initialCategoryState.sub);
  const [dimensionCategory, setDimensionCategory] = useState<DimensionCategory | 'all'>('all');
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory | 'all'>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sort, setSort] = useState<ProductSortKey>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setCategoryId(initialCategoryState.main);
    setSubcategoryId(initialCategoryState.sub);
  }, [initialCategoryState]);

  const subcategoriesForSelected = useMemo(() => {
    if (categoryId === 'all') return [];
    return catalogCategories
      .filter((c) => c.parentId === categoryId)
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          getLocalizedText(a.name, locale, a.slug).localeCompare(
            getLocalizedText(b.name, locale, b.slug),
            locale
          )
      );
  }, [catalogCategories, categoryId, locale]);

  const products = useMemo(
    () =>
      filterAndSortProducts(
        catalogProducts,
        {
          search,
          categoryId,
          subcategoryId,
          dimensionCategory,
          materialCategory,
          featuredOnly,
          sort,
        },
        locale
      ),
    [catalogProducts, search, categoryId, subcategoryId, dimensionCategory, materialCategory, featuredOnly, sort, locale]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    categoryId !== 'all' ||
    subcategoryId !== 'all' ||
    dimensionCategory !== 'all' ||
    materialCategory !== 'all' ||
    featuredOnly;

  const clearAllFilters = () => {
    setSearch('');
    setCategoryId('all');
    setSubcategoryId('all');
    setDimensionCategory('all');
    setMaterialCategory('all');
    setFeaturedOnly(false);
    setSort('featured');
  };

  return (
    <section
      id="shop-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[13px] text-[#3F392F]">
          <p>
            <strong className="font-semibold text-[#141413]">{st.demoBanner.title}:</strong>{' '}
            {activeCurrency === 'IRT'
              ? locale === 'fa'
                ? 'قیمت‌ها به تومان نمایش داده می‌شوند و پرداخت سفارش از طریق درگاه بانکی زرین‌پال انجام می‌شود.'
                : st.demoBanner.note
              : locale === 'ar'
                ? 'الأسعار معروضة بالدولار الأمريكي (USD) ويتم تسجيل الطلب للمتابعة المباشرة عبر المتجر.'
                : 'Prices are displayed in USD. International orders are registered for direct follow-up with our store.'}
          </p>
        </div>

        <SectionHeading
          kicker={st.shop.kicker}
          title={st.shop.title}
          description={st.shop.description}
          tone="light"
        />

        {/* Category Load Warning (when categories fail independently) */}
        {!catalogLoading && hasCategoriesError && !hasProductsError && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-[#D4C7B2] bg-[#F7F1E6] px-4 py-3 text-[13px] text-[#5E492D]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  locale,
                  'بارگذاری دسته‌بندی‌ها با خطا مواجه شد. نمایش محصولات ادامه دارد اما فهرست دسته‌ها ممکن است کامل نباشد.',
                  'Unable to load categories right now. Products are shown, but category filters may be incomplete.',
                  'تعذر تحميل الفئات حالياً. تُعرض المنتجات، لكن قائمة الفئات قد تكون غير مكتملة.'
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#9C815D] bg-[#FAF9F6] px-3 text-[12px] font-medium text-[#5E492D] hover:bg-[#9C815D] hover:text-[#FAF9F6]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة المحاولة')}</span>
            </button>
          </div>
        )}

        {/* Main Category Pills Strip */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-[#D6D1C6] pb-6">
          <button
            type="button"
            onClick={() => {
              setCategoryId('all');
              setSubcategoryId('all');
            }}
            aria-pressed={categoryId === 'all'}
            className={`min-h-[42px] cursor-pointer border px-4 text-[13px] font-medium transition-colors ${
              categoryId === 'all'
                ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                : 'border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] hover:border-[#9C815D]'
            }`}
          >
            {st.shop.allCategories}
          </button>
          {mainCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategoryId(cat.id);
                setSubcategoryId('all');
              }}
              aria-pressed={categoryId === cat.id}
              className={`min-h-[42px] cursor-pointer border px-4 text-[13px] font-medium transition-colors ${
                categoryId === cat.id
                  ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                  : 'border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] hover:border-[#9C815D]'
              }`}
            >
              {getLocalizedText(cat.name, locale, cat.slug)}
            </button>
          ))}
        </div>

        {/* Subcategory Pills (when a main category with subcategories is active) */}
        {subcategoriesForSelected.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSubcategoryId('all')}
              aria-pressed={subcategoryId === 'all'}
              className={`min-h-[36px] cursor-pointer border px-3 text-[12px] font-medium transition-colors ${
                subcategoryId === 'all'
                  ? 'border-[#7B6343] bg-[#7B6343] text-[#FAF9F6]'
                  : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#4F4B44] hover:border-[#7B6343]'
              }`}
            >
              {locale === 'fa' ? 'همه زیردسته‌ها' : locale === 'ar' ? 'الكل' : 'All'}
            </button>
            {subcategoriesForSelected.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubcategoryId(sub.id)}
                aria-pressed={subcategoryId === sub.id}
                className={`min-h-[36px] cursor-pointer border px-3 text-[12px] font-medium transition-colors ${
                  subcategoryId === sub.id
                    ? 'border-[#7B6343] bg-[#7B6343] text-[#FAF9F6]'
                    : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#4F4B44] hover:border-[#7B6343]'
                }`}
              >
                {getLocalizedText(sub.name, locale, sub.slug)}
              </button>
            ))}
          </div>
        )}

        {/* Search & Sort Toolbar */}
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-lg">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B655B]"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={st.shop.searchPlaceholder}
              aria-label={st.shop.searchPlaceholder}
              className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] py-2 ps-10 pe-4 text-[13px] text-[#141413] placeholder:text-[#7A7368] focus:border-[#9C815D] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#D6D1C6] bg-[#FAF9F6] px-4 text-[13px] font-medium text-[#141413] hover:border-[#141413] lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span>{st.shop.filtersHeading}</span>
            </button>

            <label htmlFor="shop-sort" className="text-[12px] text-[#58554F]">
              {st.shop.sortLabel}
            </label>
            <select
              id="shop-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as ProductSortKey)}
              className="min-h-[44px] border border-[#D6D1C6] bg-[#FAF9F6] px-4 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
            >
              <option value="featured">{st.shop.sortOptions.featured}</option>
              <option value="newest">{st.shop.sortOptions.newest}</option>
              <option value="price_asc">{st.shop.sortOptions.price_asc}</option>
              <option value="price_desc">{st.shop.sortOptions.price_desc}</option>
              <option value="name_asc">{st.shop.sortOptions.name_asc}</option>
            </select>

            <span className="tabular-nums text-[12px] text-[#58554F]">
              {formatNumber(products.length, locale)} {st.shop.resultsCountLabel}
            </span>
          </div>
        </div>

        {/* Filter Row + Results Grid */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sidebar Filters */}
          <aside
            className={`${
              mobileFiltersOpen ? 'block' : 'hidden'
            } space-y-6 border border-[#D6D1C6] bg-[#FAF9F6] p-6 lg:col-span-3 lg:block lg:self-start`}
          >
            <div className="flex items-center justify-between border-b border-[#E5E1D8] pb-3">
              <h3 className="text-[14px] font-medium text-[#141413]">{st.shop.filtersHeading}</h3>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex cursor-pointer items-center gap-1 text-[12px] text-[#7B6343] hover:text-[#141413]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{st.shop.clearFiltersLabel}</span>
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="filter-dimensions"
                className="block text-[12px] font-medium text-[#4F4B44]"
              >
                {st.shop.dimensionsLabel}
              </label>
              <select
                id="filter-dimensions"
                value={dimensionCategory}
                onChange={(e) => setDimensionCategory(e.target.value as DimensionCategory | 'all')}
                className="mt-2 min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
              >
                <option value="all">{st.shop.dimensionsOptions.all}</option>
                <option value="small">{st.shop.dimensionsOptions.small}</option>
                <option value="medium">{st.shop.dimensionsOptions.medium}</option>
                <option value="large">{st.shop.dimensionsOptions.large}</option>
                <option value="oversize">{st.shop.dimensionsOptions.oversize}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-material"
                className="block text-[12px] font-medium text-[#4F4B44]"
              >
                {st.shop.materialLabel}
              </label>
              <select
                id="filter-material"
                value={materialCategory}
                onChange={(e) => setMaterialCategory(e.target.value as MaterialCategory | 'all')}
                className="mt-2 min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
              >
                <option value="all">{st.shop.materialOptions.all}</option>
                <option value="wool">{st.shop.materialOptions.wool}</option>
                <option value="silk">{st.shop.materialOptions.silk}</option>
                <option value="wool_silk">{st.shop.materialOptions.wool_silk}</option>
                <option value="acrylic">{tr(locale, 'اکریلیک هیت‌ست', 'Acrylic', 'أكريليك')}</option>
                <option value="polyester">
                  {tr(locale, 'پلی‌استر / ابریشم مصنوعی', 'Polyester', 'بوليستر')}
                </option>
                <option value="mixed">{tr(locale, 'ترکیبی', 'Mixed', 'مختلط')}</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#141413]">
              <input
                type="checkbox"
                checked={featuredOnly}
                onChange={(e) => setFeaturedOnly(e.target.checked)}
                className="h-4 w-4 accent-[#141413]"
              />
              <span>{st.shop.featuredOnlyLabel}</span>
            </label>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {catalogLoading ? (
              <div className="flex items-center gap-3 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-[14px] text-[#58554F]">
                <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" aria-hidden="true" />
                <span>
                  {locale === 'fa'
                    ? 'در حال بارگذاری محصولات از پایگاه داده...'
                    : locale === 'ar'
                      ? 'جارٍ تحميل المنتجات...'
                      : 'Loading live catalog...'}
                </span>
              </div>
            ) : hasProductsError ? (
              <div
                role="alert"
                className="flex flex-col items-start justify-between gap-4 border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-10 text-[14px] text-[#7A3530] sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium">
                      {tr(
                        locale,
                        'بارگذاری محصولات با خطا مواجه شد.',
                        'Unable to load products right now.',
                        'تعذر تحميل المنتجات حالياً.'
                      )}
                    </p>
                    <p className="mt-1 text-[13px] text-[#5C3A37]">
                      {tr(
                        locale,
                        'لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
                        'Please check your connection and try again.',
                        'يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshCatalog()}
                  className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-5 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6]"
                >
                  <RefreshCw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
                </button>
              </div>
            ) : catalogProducts.length === 0 ? (
              <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-center">
                <h3 className="font-display text-[22px] text-[#141413]">
                  {locale === 'fa'
                    ? 'هنوز محصول فعالی در فروشگاه ثبت نشده است'
                    : locale === 'ar'
                      ? 'لا توجد منتجات منشورة حالياً'
                      : 'No active carpets published yet'}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-[14px] text-[#58554F]">
                  {locale === 'fa'
                    ? 'محصولات پس از ثبت و فعال‌سازی در پنل مدیریت به صورت لحظه‌ای در این صفحه نمایش داده می‌شوند.'
                    : locale === 'ar'
                      ? 'ستظهر السجادات هنا فور إضافتها وتفعيلها من لوحة الإدارة.'
                      : 'Carpets will appear here immediately after being added and activated in the Admin Panel.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'quote' })}
                  className="mt-6 min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343]"
                >
                  {st.nav.quoteLabel}
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-center">
                <h3 className="font-display text-[22px] text-[#141413]">
                  {st.shop.noResultsTitle}
                </h3>
                <p className="mt-2 text-[14px] text-[#58554F]">{st.shop.noResultsDescription}</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-6 min-h-[42px] cursor-pointer border border-[#141413] px-6 text-[13px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
                  >
                    {st.shop.clearFiltersLabel}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
