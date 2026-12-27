import { useEffect, useMemo, useState } from 'react';
import { Info, Search, SlidersHorizontal, X } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { categoriesService } from '../../services/categoriesService';
import { productsService } from '../../services/productsService';
import type {
  DimensionCategory,
  MaterialCategory,
  Product,
  ProductQueryFilters,
  ProductSortKey,
} from '../../types/commerce';
import { formatNumber } from '../../utils/format';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';
import { ProductCard } from './ProductCard';

interface ShopPageProps {
  initialCategorySlug?: string;
}

export function ShopPage({ initialCategorySlug }: ShopPageProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const categories = useMemo(() => categoriesService.getAllSync(), []);

  const initialCategoryId = useMemo(() => {
    if (!initialCategorySlug) return 'all';
    return categoriesService.getBySlugSync(initialCategorySlug)?.id ?? 'all';
  }, [initialCategorySlug]);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string>(initialCategoryId);
  const [dimensionCategory, setDimensionCategory] = useState<DimensionCategory | 'all'>('all');
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory | 'all'>('all');
  const [priceRange, setPriceRange] = useState<NonNullable<ProductQueryFilters['priceRange']>>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sort, setSort] = useState<ProductSortKey>('featured');
  const [products, setProducts] = useState<Product[]>([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setCategoryId(initialCategoryId);
  }, [initialCategoryId]);

  useEffect(() => {
    let active = true;
    void productsService
      .list(
        {
          search,
          categoryId,
          dimensionCategory,
          materialCategory,
          priceRange,
          featuredOnly,
          sort,
        },
        locale
      )
      .then((list) => {
        if (active) setProducts(list);
      });
    return () => {
      active = false;
    };
  }, [search, categoryId, dimensionCategory, materialCategory, priceRange, featuredOnly, sort, locale]);

  const hasActiveFilters =
    search.trim() !== '' ||
    categoryId !== 'all' ||
    dimensionCategory !== 'all' ||
    materialCategory !== 'all' ||
    priceRange !== 'all' ||
    featuredOnly;

  const clearAllFilters = () => {
    setSearch('');
    setCategoryId('all');
    setDimensionCategory('all');
    setMaterialCategory('all');
    setPriceRange('all');
    setFeaturedOnly(false);
    setSort('featured');
  };

  return (
    <section
      id="shop-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        {/* Demo catalog transparent banner */}
        <div className="mb-8 flex items-start gap-3 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[13px] text-[#3F392F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#141413]">{st.demoBanner.title}:</strong>{' '}
            {st.demoBanner.note}
          </p>
        </div>

        <SectionHeading
          kicker={st.shop.kicker}
          title={st.shop.title}
          description={st.shop.description}
          tone="light"
        />

        {/* Category Pills Strip */}
        <div className="mt-8 flex flex-wrap gap-2 border-b border-[#D6D1C6] pb-6">
          <button
            type="button"
            onClick={() => setCategoryId('all')}
            aria-pressed={categoryId === 'all'}
            className={`min-h-[40px] cursor-pointer border px-4 text-[13px] font-medium transition-colors ${
              categoryId === 'all'
                ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                : 'border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] hover:border-[#9C815D]'
            }`}
          >
            {st.shop.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryId(cat.id)}
              aria-pressed={categoryId === cat.id}
              className={`min-h-[40px] cursor-pointer border px-4 text-[13px] font-medium transition-colors ${
                categoryId === cat.id
                  ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                  : 'border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] hover:border-[#9C815D]'
              }`}
            >
              {cat.name[locale]}
            </button>
          ))}
        </div>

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
                className="mt-2 min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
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
                className="mt-2 min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
              >
                <option value="all">{st.shop.materialOptions.all}</option>
                <option value="wool">{st.shop.materialOptions.wool}</option>
                <option value="silk">{st.shop.materialOptions.silk}</option>
                <option value="wool_silk">{st.shop.materialOptions.wool_silk}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-price"
                className="block text-[12px] font-medium text-[#4F4B44]"
              >
                {st.shop.priceRangeLabel}
              </label>
              <select
                id="filter-price"
                value={priceRange}
                onChange={(e) =>
                  setPriceRange(e.target.value as NonNullable<ProductQueryFilters['priceRange']>)
                }
                className="mt-2 min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
              >
                <option value="all">{st.shop.priceOptions.all}</option>
                <option value="under_3000">{st.shop.priceOptions.under_3000}</option>
                <option value="3000_7000">{st.shop.priceOptions['3000_7000']}</option>
                <option value="over_7000">{st.shop.priceOptions.over_7000}</option>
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
            {products.length === 0 ? (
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
