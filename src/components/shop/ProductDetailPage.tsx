import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImageOff,
  Info,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import {
  formatNumber,
  formatProductPrice,
  getLocalizedText,
  hasValidPriceForLocale,
} from '../../utils/format';
import {
  localizeDensity,
  localizeDimensionsLabel,
  localizeDiscountLabel,
  localizeImageAlt,
  localizePattern,
  localizeReedCount,
  tr,
} from '../../utils/localization';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { ProductCard } from './ProductCard';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const { locale, dir } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const {
    catalogProducts,
    catalogCategories,
    catalogLoading,
    catalogError,
    catalogProductsError,
    catalogCategoriesError,
    refreshCatalog,
    activePaymentMethod,
    addToCart,
    isWishlisted,
    toggleWishlist,
    openCart,
  } = useStore();

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [mainLoaded, setMainLoaded] = useState(false);
  const [mainFailed, setMainFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const product = useMemo(
    () => catalogProducts.find((p) => p.slug === slug) ?? null,
    [catalogProducts, slug]
  );

  const categoryName = useMemo(() => {
    if (!product) return '';
    const main = catalogCategories.find((c) => c.id === product.categoryId);
    const sub = product.subcategoryId
      ? catalogCategories.find((c) => c.id === product.subcategoryId)
      : undefined;
    const parts = [
      main ? getLocalizedText(main.name, locale) : '',
      sub ? getLocalizedText(sub.name, locale) : '',
    ].filter(Boolean);
    return parts.join(' / ');
  }, [product, catalogCategories, locale]);

  const related = useMemo(() => {
    if (!product) return [];
    return catalogProducts
      .filter((p) => {
        if (p.id === product.id) return false;
        return product.categoryId ? p.categoryId === product.categoryId : true;
      })
      .slice(0, 4);
  }, [product, catalogProducts]);

  const galleryLength = product
    ? product.images.length > 0
      ? product.images.length
      : product.mainImageUrl
        ? 1
        : 0
    : 0;

  const activeGalleryUrl = product
    ? product.images.length > 0
      ? (product.images[activeImageIndex] ?? product.images[0])?.url ?? ''
      : product.mainImageUrl
    : '';

  const showPrevImage = useCallback(() => {
    if (galleryLength <= 1) return;
    setZoomedIn(false);
    setActiveImageIndex((idx) => (idx - 1 + galleryLength) % galleryLength);
  }, [galleryLength]);

  const showNextImage = useCallback(() => {
    if (galleryLength <= 1) return;
    setZoomedIn(false);
    setActiveImageIndex((idx) => (idx + 1) % galleryLength);
  }, [galleryLength]);

  useEffect(() => {
    setActiveImageIndex(0);
    setQuantity(1);
    setZoomOpen(false);
    setZoomedIn(false);
    setFeedback(null);
  }, [slug]);

  useEffect(() => {
    setMainLoaded(false);
    setMainFailed(false);
  }, [activeGalleryUrl]);

  useEffect(() => {
    if (!zoomOpen) {
      setZoomedIn(false);
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setZoomOpen(false);
      } else if (event.key === 'ArrowRight') {
        if (dir === 'rtl') showPrevImage();
        else showNextImage();
      } else if (event.key === 'ArrowLeft') {
        if (dir === 'rtl') showNextImage();
        else showPrevImage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen, dir, showPrevImage, showNextImage]);

  const handleLightboxMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (!zoomedIn) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  if (catalogLoading) {
    return (
      <section className="min-h-[60vh] bg-[#F6F5F1] py-20 text-[#141413]">
        <Container>
          <div className="h-96 animate-pulse border border-[#D6D1C6] bg-[#ECE9E2]" />
        </Container>
      </section>
    );
  }

  const hasProductsLoadError = Boolean(
    catalogProductsError || (catalogError && !product)
  );

  if (hasProductsLoadError) {
    return (
      <section className="min-h-[60vh] border-t border-[#E0DCD3] bg-[#F6F5F1] py-20 text-[#141413]">
        <Container className="max-w-xl text-center">
          <div
            role="alert"
            className="border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-10 text-[#7A3530]"
          >
            <AlertCircle className="mx-auto h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
            <h1 className="font-display mt-3 text-[26px] text-[#7A3530]">
              {tr(
                locale,
                'خطا در دریافت اطلاعات محصول',
                'Unable to load product details',
                'تعذر تحميل تفاصيل المنتج'
              )}
            </h1>
            <p className="mt-2 text-[14px] text-[#5C3A37]">
              {tr(
                locale,
                'ارتباط برای دریافت اطلاعات کاتالوگ برقرار نشد. لطفاً دوباره تلاش کنید.',
                'We could not load catalog information right now. Please try again.',
                'تعذر تحميل بيانات الكتالوج حالياً. يرجى المحاولة مرة أخرى.'
              )}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void refreshCatalog()}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6]"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ page: 'shop' })}
                className="min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6]"
              >
                {st.product.backToShopLabel}
              </button>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="min-h-[60vh] border-t border-[#E0DCD3] bg-[#F6F5F1] py-20 text-[#141413]">
        <Container className="text-center">
          <h1 className="font-display text-[32px] text-[#141413]">{st.product.notFoundTitle}</h1>
          <p className="mt-3 text-[14px] text-[#58554F]">{st.product.notFoundDescription}</p>
          <button
            type="button"
            onClick={() => navigateTo({ page: 'shop' })}
            className="mt-8 min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6]"
          >
            {st.product.backToShopLabel}
          </button>
        </Container>
      </section>
    );
  }

  const gallery =
    product.images.length > 0
      ? product.images
      : product.mainImageUrl
        ? [
            {
              id: 'primary',
              url: product.mainImageUrl,
              storagePath: '',
              alt: getLocalizedText(product.name, locale, product.sku),
              sortOrder: 0,
              isPrimary: true,
            },
          ]
        : [];

  const activeImage = gallery[activeImageIndex] ?? gallery[0];
  const title = getLocalizedText(product.name, locale, product.sku);
  const description = getLocalizedText(product.description, locale);
  const materialText = getLocalizedText(product.material, locale);
  const colorText = getLocalizedText(product.color, locale);
  const dimensionsText = localizeDimensionsLabel(
    product.dimensionsLabel,
    locale,
    product.widthCm,
    product.lengthCm
  );
  const patternText = localizePattern(product.pattern, locale);
  const reedCountText = localizeReedCount(product.reedCount, locale);
  const densityText = localizeDensity(product.density, locale);
  const wishlisted = isWishlisted(product.id);
  const outOfStock = product.availability === 'out_of_stock' || product.stockQuantity <= 0;
  const priceValid = hasValidPriceForLocale(product, locale);
  const cannotOrder = !product.isActive || outOfStock || !priceValid;

  const badgeText =
    product.badge === 'discount'
      ? localizeDiscountLabel(product.discountLabel, locale)
      : product.badge === 'featured'
        ? tr(locale, 'محصول ویژه', 'Featured', 'منتج مميز')
        : '';

  const handleAddToCart = () => {
    if (cannotOrder) return;
    const res = addToCart(product.id, quantity);
    if (res.ok) {
      setFeedback({ type: 'ok', text: st.product.addedToCartMessage });
      openCart();
    } else if (res.reason === 'max_stock') {
      setFeedback({ type: 'warn', text: st.product.maxStockMessage });
    } else if (res.reason === 'price_unset') {
      setFeedback({
        type: 'warn',
        text: tr(
          locale,
          'قیمت تومانی این فرش هنوز ثبت نشده است.',
          'The USD price for this carpet is not yet set.',
          'لم يُحدد السعر بالدولار لهذه السجادة بعد.'
        ),
      });
    }
  };

  return (
    <section
      id="product-detail"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-10 text-[#141413] sm:py-16"
    >
      <Container>
        <div className="mb-8">
          <button
            type="button"
            onClick={() => navigateTo({ page: 'shop' })}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-[13px] font-medium text-[#4F4B44] transition-colors hover:text-[#141413]"
          >
            <BackIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            <span>{st.product.backToShopLabel}</span>
          </button>
        </div>

        {catalogCategoriesError && (
          <div
            role="status"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#D4C7B2] bg-[#F7F1E6] px-4 py-3 text-[12px] text-[#5E492D]"
          >
            <span>
              {tr(
                locale,
                'اطلاعات دسته‌بندی این محصول موقتاً در دسترس نیست.',
                'Category details for this product are temporarily unavailable.',
                'بيانات الفئة لهذا المنتج غير متاحة مؤقتاً.'
              )}
            </span>
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="inline-flex cursor-pointer items-center gap-1.5 font-medium underline underline-offset-4 hover:text-[#141413]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة المحاولة')}</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Gallery */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[3/4] w-full overflow-hidden border border-[#D9D5CC] bg-[#ECE9E2]">
              {activeImage && !mainFailed ? (
                <>
                  {!mainLoaded && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 animate-pulse bg-[#E3DED3]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label={st.product.zoomHint}
                    className="group relative block h-full w-full cursor-zoom-in"
                  >
                    <img
                      src={activeImage.url}
                      alt={localizeImageAlt(activeImage.alt, title, locale)}
                      decoding="async"
                      fetchPriority="high"
                      sizes="(min-width: 1024px) 48vw, 100vw"
                      onLoad={() => setMainLoaded(true)}
                      onError={() => setMainFailed(true)}
                      className={`h-full w-full object-cover transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${
                        mainLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                    <span className="absolute end-3 bottom-3 inline-flex items-center gap-1.5 bg-[#080808]/80 px-3 py-1.5 text-[11px] text-[#F5F3EE]">
                      <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                      <span>{st.product.zoomHint}</span>
                    </span>
                  </button>

                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={showPrevImage}
                        aria-label={tr(locale, 'تصویر قبلی', 'Previous image', 'الصورة السابقة')}
                        className="absolute start-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center border border-[#D9D5CC]/90 bg-[#FFFFFF]/88 text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#FFFFFF]"
                      >
                        <PrevIcon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={showNextImage}
                        aria-label={tr(locale, 'تصویر بعدی', 'Next image', 'الصورة التالية')}
                        className="absolute end-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center border border-[#D9D5CC]/90 bg-[#FFFFFF]/88 text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#FFFFFF]"
                      >
                        <NextIcon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                      </button>
                      <span
                        dir="ltr"
                        className="tabular-nums pointer-events-none absolute start-3 bottom-3 bg-[#080808]/75 px-2.5 py-1 text-[11px] text-[#F5F3EE]"
                      >
                        {activeImageIndex + 1} / {gallery.length}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#8A8377]">
                  <ImageOff className="h-10 w-10" strokeWidth={1.4} />
                  <span className="text-[13px]">
                    {tr(
                      locale,
                      'تصویری برای این فرش ثبت نشده است',
                      'No image available',
                      'لا توجد صورة متاحة لهذه السجادة'
                    )}
                  </span>
                </div>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5">
                {gallery.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-pressed={idx === activeImageIndex}
                    className={`aspect-[4/3] cursor-pointer overflow-hidden border bg-[#ECE9E2] transition-opacity ${
                      idx === activeImageIndex
                        ? 'border-[#141413] opacity-100'
                        : 'border-[#D9D5CC] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={localizeImageAlt(img.alt, title, locale)}
                      loading="lazy"
                      decoding="async"
                      sizes="(min-width: 1024px) 10vw, 25vw"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info & Actions */}
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              {categoryName && (
                <p className="text-[12px] font-medium text-[#7B6343]">{categoryName}</p>
              )}
              {badgeText && (
                <span
                  className={`border px-2.5 py-0.5 text-[11px] font-medium ${
                    product.badge === 'discount'
                      ? 'border-[#8D4B46] bg-[#8D4B46] text-[#FFFFFF]'
                      : 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                  }`}
                >
                  {badgeText}
                </span>
              )}
            </div>

            <h1 className="font-display mt-2 text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.2] text-[#141413]">
              {title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-[#D6D1C6] pb-6">
              <div>
                <p className="text-[11px] text-[#6B655B]">{st.shop.demoPriceLabel}</p>
                <p
                  className={`tabular-nums text-[26px] font-semibold ${
                    priceValid ? 'text-[#141413]' : 'text-[#8D4B46]'
                  }`}
                >
                  {formatProductPrice(product, locale)}
                </p>
              </div>
              <span className="border border-[#9C815D] bg-[#EFECE5] px-3 py-1 text-[12px] font-medium text-[#5A472D]">
                {st.shop.availability[product.availability]}
              </span>
            </div>

            {description && (
              <p className="mt-6 whitespace-pre-line text-[15px] leading-[1.9] text-[#4A463F]">
                {description}
              </p>
            )}

            {/* Locale-specific purchase notice */}
            <div className="mt-6 flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[12px] leading-[1.7] text-[#3F392F]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
              <p>
                {activePaymentMethod === 'zarinpal'
                  ? 'قیمت این محصول به تومان است و ثبت سفارش در نسخه فارسی از طریق درگاه بانکی زرین‌پال (پس از فعال‌سازی مرچنت سرور) انجام می‌شود.'
                  : locale === 'ar'
                    ? 'السعر معروض بالدولار الأمريكي (USD). عند إرسال الطلب ستتلقى رمز تتبع لمتابعة طلبك مباشرة مع متجرنا دون دفع إلكتروني.'
                    : 'Pricing is displayed in USD. Placing an order generates a tracking code so you can follow up directly with our store without online payment.'}
              </p>
            </div>

            {/* Quantity & Action Buttons */}
            <div className="mt-7 space-y-4">
              {!cannotOrder ? (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center border border-[#D6D1C6] bg-[#FAF9F6]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="-"
                      className="inline-flex h-12 w-11 cursor-pointer items-center justify-center text-[#141413] hover:bg-[#ECE9E2]"
                    >
                      <Minus className="h-4 w-4" strokeWidth={1.6} />
                    </button>
                    <span className="tabular-nums min-w-[2.5rem] text-center text-[14px] font-medium">
                      {formatNumber(quantity, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(product.stockQuantity, q + 1))
                      }
                      aria-label="+"
                      className="inline-flex h-12 w-11 cursor-pointer items-center justify-center text-[#141413] hover:bg-[#ECE9E2]"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.6} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343]"
                  >
                    <ShoppingBag className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    <span>{st.product.addToCartLabel}</span>
                  </button>
                </div>
              ) : (
                <p className="border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]">
                  {!priceValid
                    ? locale === 'fa'
                      ? 'قیمت تومانی این فرش هنوز ثبت نشده است. لطفاً برای استعلام قیمت اقدام کنید.'
                      : locale === 'ar'
                        ? 'السعر بالدولار غير محدد حالياً. يُرجى طلب عرض سعر.'
                        : 'USD price is currently unavailable for this carpet. Please request a quote.'
                    : st.product.outOfStockLabel}
                </p>
              )}

              {feedback && (
                <p
                  role="status"
                  className={`flex items-center gap-2 text-[13px] ${
                    feedback.type === 'ok' ? 'text-[#2E5438]' : 'text-[#7B6343]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                  <span>{feedback.text}</span>
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-pressed={wishlisted}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border px-4 text-[13px] font-medium transition-colors ${
                    wishlisted
                      ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                      : 'border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] hover:border-[#141413]'
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    strokeWidth={1.6}
                    fill={wishlisted ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>
                    {wishlisted ? st.product.inWishlistLabel : st.product.addToWishlistLabel}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'quote' })}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center border border-[#9C815D] bg-transparent px-4 text-[13px] font-medium text-[#141413] transition-colors hover:bg-[#9C815D] hover:text-[#080808]"
                >
                  {st.product.requestQuoteLabel}
                </button>
              </div>
            </div>

            {/* Technical Specifications */}
            <div className="mt-10 border-t border-[#D6D1C6] pt-8">
              <h2 className="font-display text-[22px] text-[#141413]">{st.product.specsHeading}</h2>
              <dl className="mt-4 divide-y divide-[#E0DCD3] border-y border-[#E0DCD3] text-[13px]">
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.skuLabel}</dt>
                  <dd dir="ltr" className="tabular-nums font-mono text-[#141413]">
                    {product.sku}
                  </dd>
                </div>
                {categoryName && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">
                      {locale === 'fa' ? 'دسته‌بندی' : locale === 'ar' ? 'الفئة' : 'Category'}
                    </dt>
                    <dd className="text-[#141413]">{categoryName}</dd>
                  </div>
                )}
                {dimensionsText && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">{st.product.dimensionsLabel}</dt>
                    <dd dir={locale === 'en' ? 'ltr' : 'rtl'} className="tabular-nums text-[#141413]">
                      {dimensionsText}
                    </dd>
                  </div>
                )}
                {materialText && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">{st.product.materialLabel}</dt>
                    <dd className="text-[#141413]">{materialText}</dd>
                  </div>
                )}
                {colorText && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">{st.product.colorLabel}</dt>
                    <dd className="text-[#141413]">{colorText}</dd>
                  </div>
                )}
                {patternText && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'طرح و نقشه', 'Pattern', 'التصميم / النقشة')}
                    </dt>
                    <dd className="text-[#141413]">{patternText}</dd>
                  </div>
                )}
                {reedCountText && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'شانه', 'Reed count', 'عدد المشط')}
                    </dt>
                    <dd className="text-[#141413]">{reedCountText}</dd>
                  </div>
                )}
                {densityText && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'تراکم', 'Density', 'الكثافة')}
                    </dt>
                    <dd className="text-[#141413]">{densityText}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.availabilityLabel}</dt>
                  <dd className="text-[#141413]">{st.shop.availability[product.availability]}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.stockCountLabel}</dt>
                  <dd className="tabular-nums text-[#141413]">
                    {formatNumber(product.stockQuantity, locale)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="mt-20 border-t border-[#D6D1C6] pt-14">
            <h2 className="font-display text-[28px] text-[#141413]">{st.product.relatedHeading}</h2>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        )}
      </Container>

      {/* Zoom Lightbox */}
      {zoomOpen && activeImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/92 p-4"
        >
          <div className="absolute end-5 top-5 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomedIn((z) => !z);
              }}
              aria-label={
                zoomedIn
                  ? tr(locale, 'کوچک‌نمایی', 'Zoom out', 'تصغير')
                  : tr(locale, 'بزرگ‌نمایی', 'Zoom in', 'تكبير')
              }
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#FAF9F6]/40 bg-[#080808]/80 text-[#FAF9F6] transition-colors hover:border-[#9C815D]"
            >
              {zoomedIn ? (
                <ZoomOut className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <ZoomIn className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label={st.product.closeZoomLabel}
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#FAF9F6]/40 bg-[#080808]/80 text-[#FAF9F6] transition-colors hover:border-[#9C815D]"
            >
              <X className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrevImage();
                }}
                aria-label={tr(locale, 'تصویر قبلی', 'Previous image', 'الصورة السابقة')}
                className="absolute start-4 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center border border-[#FAF9F6]/40 bg-[#080808]/80 text-[#FAF9F6] transition-colors hover:border-[#9C815D]"
              >
                <PrevIcon className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showNextImage();
                }}
                aria-label={tr(locale, 'تصویر بعدی', 'Next image', 'الصورة التالية')}
                className="absolute end-4 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center border border-[#FAF9F6]/40 bg-[#080808]/80 text-[#FAF9F6] transition-colors hover:border-[#9C815D]"
              >
                <NextIcon className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
              </button>
              <span
                dir="ltr"
                className="tabular-nums pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 border border-[#FAF9F6]/30 bg-[#080808]/80 px-3 py-1 text-[12px] text-[#FAF9F6]"
              >
                {activeImageIndex + 1} / {gallery.length}
              </span>
            </>
          )}

          <div
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              if (!zoomedIn && rect.width && rect.height) {
                setZoomOrigin({
                  x: Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)),
                  y: Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)),
                });
              }
              setZoomedIn((z) => !z);
            }}
            onMouseMove={handleLightboxMouseMove}
            className={`flex max-h-[90vh] max-w-[92vw] items-center justify-center overflow-hidden ${
              zoomedIn ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <img
              src={activeImage.url}
              alt={localizeImageAlt(activeImage.alt, title, locale)}
              style={{
                transform: zoomedIn ? 'scale(2)' : 'scale(1)',
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              }}
              className="max-h-[90vh] max-w-[92vw] object-contain transition-transform duration-200 ease-out select-none"
            />
          </div>
        </div>
      )}
    </section>
  );
}
