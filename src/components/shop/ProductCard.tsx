import { useEffect, useState } from 'react';
import { Check, Heart, ImageOff, ShoppingBag } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import type { Product } from '../../types/commerce';
import {
  formatProductPrice,
  getLocalizedText,
  hasValidPriceForLocale,
} from '../../utils/format';
import {
  localizeDimensionsLabel,
  localizeDiscountLabel,
  tr,
} from '../../utils/localization';
import { navigateTo } from '../../utils/router';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { addToCart, isWishlisted, toggleWishlist, openCart } = useStore();
  const [justAdded, setJustAdded] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
  }, [product.mainImageUrl]);

  const wishlisted = isWishlisted(product.id);
  const outOfStock = product.availability === 'out_of_stock' || product.stockQuantity <= 0;
  const priceValid = hasValidPriceForLocale(product, locale);
  const cannotAdd = !product.isActive || outOfStock || !priceValid;
  const title = getLocalizedText(product.name, locale, product.sku);
  const dimensionsText = localizeDimensionsLabel(
    product.dimensionsLabel,
    locale,
    product.widthCm,
    product.lengthCm
  );
  const badgeText =
    product.badge === 'discount'
      ? localizeDiscountLabel(product.discountLabel, locale)
      : product.badge === 'featured'
        ? tr(locale, 'ویژه', 'Featured', 'مميز')
        : '';

  const handleAdd = () => {
    if (cannotAdd) return;
    const res = addToCart(product.id, 1);
    if (res.ok) {
      setJustAdded(true);
      openCart();
      window.setTimeout(() => setJustAdded(false), 1600);
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden border border-[#D9D5CC] bg-[#FFFFFF] transition-colors duration-200 hover:border-[#9C815D]">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#ECE9E2]">
        <a
          href={`#/product/${encodeURIComponent(product.slug)}`}
          onClick={(e) => {
            e.preventDefault();
            navigateTo({ page: 'product', slug: product.slug });
          }}
          className="block h-full w-full"
        >
          {product.mainImageUrl && !imageFailed ? (
            <>
              {!imageLoaded && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 animate-pulse bg-[#E3DED3]"
                />
              )}
              <img
                src={product.mainImageUrl}
                alt={title}
                loading="lazy"
                decoding="async"
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageFailed(true)}
                className={`h-full w-full object-cover object-center transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] ${
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#8A8377]">
              <ImageOff className="h-8 w-8" strokeWidth={1.4} aria-hidden="true" />
              <span className="text-[12px]">
                {tr(locale, 'بدون تصویر', 'No image', 'لا توجد صورة')}
              </span>
            </div>
          )}
        </a>

        {badgeText && (
          <span
            className={`absolute start-3 top-3 border px-2.5 py-1 text-[11px] font-medium ${
              product.badge === 'discount'
                ? 'border-[#8D4B46] bg-[#8D4B46] text-[#FFFFFF]'
                : 'border-[#141413] bg-[#141413]/90 text-[#FAF9F6]'
            }`}
          >
            {badgeText}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-pressed={wishlisted}
          aria-label={wishlisted ? st.product.inWishlistLabel : st.product.addToWishlistLabel}
          className={`absolute end-3 top-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center border transition-colors ${
            wishlisted
              ? 'border-[#111111] bg-[#111111] text-[#FFFFFF]'
              : 'border-[#D9D5CC]/90 bg-[#FFFFFF]/92 text-[#111111] hover:border-[#9C815D]'
          }`}
        >
          <Heart
            className="h-4 w-4"
            strokeWidth={1.6}
            fill={wishlisted ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between bg-[#FFFFFF] p-5 text-start">
        <div className="flex flex-col">
          <div className="flex flex-col gap-[7px]">
            <h3 className="text-[18px] leading-[1.35] font-semibold text-[#111111] sm:text-[19px]">
              <a
                href={`#/product/${encodeURIComponent(product.slug)}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo({ page: 'product', slug: product.slug });
                }}
                className="transition-colors hover:text-[#7B6343]"
              >
                {title}
              </a>
            </h3>

            <p
              className={`tabular-nums text-[15px] leading-[1.5] font-normal sm:text-[16px] ${
                priceValid ? 'text-[#555555]' : 'text-[#8D4B46]'
              }`}
            >
              {formatProductPrice(product, locale)}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] leading-[1.5] font-normal text-[#555555]">
            <span>{st.shop.availability[product.availability]}</span>
            {dimensionsText && (
              <span className="tabular-nums" dir={locale === 'en' ? 'ltr' : 'rtl'}>
                {dimensionsText}
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-[#EFECE6] pt-4">
          <button
            type="button"
            disabled={cannotAdd}
            onClick={handleAdd}
            className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-3 text-[12px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{st.shop.addedLabel}</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {!priceValid
                    ? tr(locale, 'قیمت ثبت نشده', 'Price unset', 'السعر غير محدد')
                    : outOfStock
                      ? st.shop.availability.out_of_stock
                      : st.shop.addToCartLabel}
                </span>
              </>
            )}
          </button>
          <a
            href={`#/product/${encodeURIComponent(product.slug)}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo({ page: 'product', slug: product.slug });
            }}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center border border-[#D6D1C6] px-3.5 text-[12px] font-medium text-[#141413] transition-colors hover:border-[#141413]"
          >
            {st.shop.viewProductLabel}
          </a>
        </div>
      </div>
    </article>
  );
}
