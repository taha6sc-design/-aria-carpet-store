import { useState } from 'react';
import { Check, Heart, ShoppingBag } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import type { Product } from '../../types/commerce';
import { formatDemoPrice } from '../../utils/format';
import { navigateTo } from '../../utils/router';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { addToCart, isWishlisted, toggleWishlist, openCart } = useStore();
  const [justAdded, setJustAdded] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const outOfStock = product.availability === 'out_of_stock' || product.stockQuantity <= 0;

  const handleAdd = () => {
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
          <img
            src={product.mainImageUrl}
            alt={product.name[locale]}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
        </a>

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

      <div
        dir={locale === 'en' ? 'ltr' : 'rtl'}
        className={`flex flex-1 flex-col justify-between bg-[#FFFFFF] p-5 font-['Vazirmatn',sans-serif] ${
          locale === 'en' ? 'text-left' : 'text-right'
        }`}
      >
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
                {product.name[locale]}
              </a>
            </h3>

            <p className="tabular-nums text-[15px] leading-[1.5] font-normal text-[#555555] sm:text-[16px]">
              {formatDemoPrice(product.priceUsd, locale)}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] leading-[1.5] font-normal text-[#555555]">
            <span>{st.shop.availability[product.availability]}</span>
            <span className="tabular-nums" dir="ltr">
              {product.dimensionsLabel}
            </span>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-[#EFECE6] pt-4">
          <button
            type="button"
            disabled={outOfStock}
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
                <span>{st.shop.addToCartLabel}</span>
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
