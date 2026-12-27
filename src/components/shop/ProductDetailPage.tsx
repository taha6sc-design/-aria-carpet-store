import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Heart,
  Info,
  Minus,
  Plus,
  ShoppingBag,
  X,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { productsService } from '../../services/productsService';
import type { Product } from '../../types/commerce';
import { formatDemoPrice, formatNumber } from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { ProductCard } from './ProductCard';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const { locale, dir } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { addToCart, isWishlisted, toggleWishlist, openCart } = useStore();

  const [product, setProduct] = useState<Product | null | undefined>(undefined);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  useEffect(() => {
    let active = true;
    setProduct(undefined);
    setActiveImageIndex(0);
    setQuantity(1);
    setFeedback(null);

    void productsService.getBySlug(slug).then(async (found) => {
      if (!active) return;
      setProduct(found);
      if (found) {
        const rel = await productsService.getRelated(found, 4);
        if (active) setRelated(rel);
      }
    });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!zoomOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  if (product === undefined) {
    return (
      <section className="min-h-[60vh] bg-[#F6F5F1] py-20 text-[#141413]">
        <Container>
          <div className="h-96 animate-pulse border border-[#D6D1C6] bg-[#ECE9E2]" />
        </Container>
      </section>
    );
  }

  if (product === null) {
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

  const activeImage = product.images[activeImageIndex] ?? product.images[0];
  const wishlisted = isWishlisted(product.id);
  const outOfStock = product.availability === 'out_of_stock' || product.stockQuantity <= 0;

  const handleAddToCart = () => {
    const res = addToCart(product.id, quantity);
    if (res.ok) {
      setFeedback({ type: 'ok', text: st.product.addedToCartMessage });
      openCart();
    } else if (res.reason === 'max_stock') {
      setFeedback({ type: 'warn', text: st.product.maxStockMessage });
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

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Gallery */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[3/4] w-full overflow-hidden border border-[#D9D5CC] bg-[#ECE9E2]">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label={st.product.zoomHint}
                className="group relative block h-full w-full cursor-zoom-in"
              >
                <img
                  src={activeImage.url}
                  alt={activeImage.alt[locale]}
                  className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                />
                <span className="absolute end-3 bottom-3 inline-flex items-center gap-1.5 bg-[#080808]/80 px-3 py-1.5 text-[11px] text-[#F5F3EE]">
                  <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>{st.product.zoomHint}</span>
                </span>
              </button>
            </div>

            {product.images.length > 1 && (
              <div className="mt-4 grid grid-cols-4 gap-3">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-pressed={idx === activeImageIndex}
                    className={`aspect-[4/3] cursor-pointer overflow-hidden border transition-colors ${
                      idx === activeImageIndex
                        ? 'border-[#141413]'
                        : 'border-[#D9D5CC] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.alt[locale]}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info & Actions */}
          <div className="lg:col-span-6">
            <p className="text-[12px] font-medium text-[#7B6343]">{product.shortLabel[locale]}</p>
            <h1 className="font-display mt-2 text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.2] text-[#141413]">
              {product.name[locale]}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-[#D6D1C6] pb-6">
              <div>
                <p className="text-[11px] text-[#6B655B]">{st.shop.demoPriceLabel}</p>
                <p className="tabular-nums text-[26px] font-semibold text-[#141413]">
                  {formatDemoPrice(product.priceUsd, locale)}
                </p>
              </div>
              <span className="border border-[#9C815D] bg-[#EFECE5] px-3 py-1 text-[12px] font-medium text-[#5A472D]">
                {st.shop.availability[product.availability]}
              </span>
            </div>

            <p className="mt-6 text-[15px] leading-[1.9] text-[#4A463F]">
              {product.description[locale]}
            </p>

            {/* Demo disclaimer */}
            <div className="mt-6 flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[12px] leading-[1.7] text-[#3F392F]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
              <p>{st.product.demoNotice}</p>
            </div>

            {/* Quantity & Action Buttons */}
            <div className="mt-7 space-y-4">
              {!outOfStock ? (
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
                  {st.product.outOfStockLabel}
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
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.originLabel}</dt>
                  <dd className="text-[#141413]">{product.origin[locale]}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.dimensionsLabel}</dt>
                  <dd dir="ltr" className="tabular-nums text-[#141413]">
                    {product.dimensionsLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.materialLabel}</dt>
                  <dd className="text-[#141413]">{product.material[locale]}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.colorLabel}</dt>
                  <dd className="text-[#141413]">{product.color[locale]}</dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-[#6B655B]">{st.product.weavingLabel}</dt>
                  <dd className="text-[#141413]">{product.weavingTechnique[locale]}</dd>
                </div>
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
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={product.name[locale]}
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label={st.product.closeZoomLabel}
            className="absolute end-5 top-5 inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#FAF9F6]/40 bg-[#080808]/80 text-[#FAF9F6] hover:border-[#9C815D]"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <img
            src={activeImage.url}
            alt={activeImage.alt[locale]}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] object-contain"
          />
        </div>
      )}
    </section>
  );
}
