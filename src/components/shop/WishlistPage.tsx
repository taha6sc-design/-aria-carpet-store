import { ImageOff, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import {
  formatProductPrice,
  getLocalizedText,
  hasValidPriceForLocale,
} from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function WishlistPage() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { wishlistProducts, removeFromWishlist, moveWishlistToCart } = useStore();

  return (
    <section
      id="wishlist-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <SectionHeading
          kicker={st.wishlist.kicker}
          title={st.wishlist.title}
          description={st.wishlist.description}
          tone="light"
        />
        <p className="mt-4 text-[12px] text-[#6B655B]">{st.wishlist.guestSyncNote}</p>

        {wishlistProducts.length === 0 ? (
          <div className="mt-10 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-center">
            <h2 className="font-display text-[24px] text-[#141413]">{st.wishlist.emptyTitle}</h2>
            <p className="mt-2 text-[14px] text-[#58554F]">{st.wishlist.emptyDescription}</p>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'shop' })}
              className="mt-7 min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6]"
            >
              {st.cart.continueShoppingLabel}
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {wishlistProducts.map((product) => {
              const title = getLocalizedText(product.name, locale, product.sku);
              const priceValid = hasValidPriceForLocale(product, locale);
              const outOfStock =
                product.availability === 'out_of_stock' || product.stockQuantity <= 0;

              return (
                <article
                  key={product.id}
                  className="flex flex-col border border-[#D9D5CC] bg-[#FAF9F6]"
                >
                  <a
                    href={`#/product/${encodeURIComponent(product.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo({ page: 'product', slug: product.slug });
                    }}
                    className="aspect-[3/4] w-full overflow-hidden bg-[#ECE9E2]"
                  >
                    {product.mainImageUrl ? (
                      <img
                        src={product.mainImageUrl}
                        alt={title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#8A8377]">
                        <ImageOff className="h-8 w-8" strokeWidth={1.4} />
                      </div>
                    )}
                  </a>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="font-display text-[20px] text-[#141413]">{title}</h3>
                      <p
                        className={`tabular-nums mt-2 text-[15px] font-semibold ${
                          priceValid ? 'text-[#141413]' : 'text-[#8D4B46]'
                        }`}
                      >
                        {formatProductPrice(product, locale)}
                      </p>
                    </div>
                    <div className="mt-4 flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={!priceValid || outOfStock}
                        onClick={() => moveWishlistToCart(product.id)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-3 text-[12px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-50"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.6} />
                        <span>{st.wishlist.moveToCartLabel}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(product.id)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 border border-[#D6D1C6] text-[12px] text-[#58554F] hover:border-[#7A3530] hover:text-[#7A3530]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>{st.wishlist.removeLabel}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Container>
    </section>
  );
}
