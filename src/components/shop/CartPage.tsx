import { ImageOff, Minus, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatCurrencyAmount, formatNumber, getLocalizedText } from '../../utils/format';
import { localizeDimensionsLabel, tr } from '../../utils/localization';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function CartPage() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    activeCurrency,
    isCartStockValid,
    isCartPriceValid,
    updateCartQuantity,
    removeFromCart,
  } = useStore();

  const canCheckout = isCartStockValid && isCartPriceValid;

  return (
    <section
      id="cart-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <SectionHeading
          kicker={st.cart.kicker}
          title={st.cart.title}
          description={st.cart.demoPriceNote}
          tone="light"
        />

        {cartItems.length === 0 ? (
          <div className="mt-10 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-center">
            <h2 className="font-display text-[26px] text-[#141413]">{st.cart.emptyTitle}</h2>
            <p className="mt-2 text-[14px] text-[#58554F]">{st.cart.emptyDescription}</p>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'shop' })}
              className="mt-7 min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343]"
            >
              {st.cart.continueShoppingLabel}
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ul className="divide-y divide-[#D6D1C6] border-y border-[#D6D1C6]">
                {cartItems.map(
                  ({ product, quantity, unitPrice, lineTotal, isStockValid, hasValidCurrencyPrice }) => {
                    const title = getLocalizedText(product.name, locale, product.sku);
                    const dims = localizeDimensionsLabel(
                      product.dimensionsLabel,
                      locale,
                      product.widthCm,
                      product.lengthCm
                    );
                    return (
                      <li key={product.id} className="flex flex-col gap-5 py-6 sm:flex-row">
                        {product.mainImageUrl ? (
                          <img
                            src={product.mainImageUrl}
                            alt={title}
                            className="h-32 w-24 shrink-0 border border-[#D9D5CC] object-cover"
                          />
                        ) : (
                          <div className="flex h-32 w-24 shrink-0 items-center justify-center border border-[#D9D5CC] bg-[#ECE9E2] text-[#8A8377]">
                            <ImageOff className="h-6 w-6" strokeWidth={1.4} />
                          </div>
                        )}
                        <div className="flex flex-1 flex-col justify-between gap-4">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <h3 className="font-display text-[22px] text-[#141413]">
                                <a
                                  href={`#/product/${encodeURIComponent(product.slug)}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    navigateTo({ page: 'product', slug: product.slug });
                                  }}
                                  className="hover:text-[#7B6343]"
                                >
                                  {title}
                                </a>
                              </h3>
                              <p
                                dir={locale === 'en' ? 'ltr' : 'rtl'}
                                className="tabular-nums mt-1 text-[12px] text-[#58554F]"
                              >
                                {dims ? `${dims} · ` : ''}
                                <span dir="ltr" className="font-mono">{product.sku}</span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCart(product.id)}
                              aria-label={`${st.cart.removeLabel}: ${title}`}
                              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#D6D1C6] px-3 text-[12px] text-[#58554F] hover:border-[#7A3530] hover:text-[#7A3530]"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>{st.cart.removeLabel}</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <div className="flex items-center border border-[#D6D1C6] bg-[#FAF9F6]">
                                <button
                                  type="button"
                                  onClick={() => updateCartQuantity(product.id, quantity - 1)}
                                  aria-label="-"
                                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center hover:bg-[#ECE9E2]"
                                >
                                  <Minus className="h-4 w-4" />
                                </button>
                                <span className="tabular-nums min-w-[2.5rem] text-center text-[13px] font-medium">
                                  {formatNumber(quantity, locale)}
                                </span>
                                <button
                                  type="button"
                                  disabled={quantity >= product.stockQuantity}
                                  onClick={() => updateCartQuantity(product.id, quantity + 1)}
                                  aria-label="+"
                                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center hover:bg-[#ECE9E2] disabled:opacity-40"
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              </div>
                              <span className="text-[12px] text-[#58554F]">
                                {st.cart.unitPriceLabel}:{' '}
                                <strong
                                  className={`tabular-nums font-medium ${
                                    hasValidCurrencyPrice ? 'text-[#141413]' : 'text-[#8D4B46]'
                                  }`}
                                >
                                  {formatCurrencyAmount(unitPrice, activeCurrency, locale)}
                                </strong>
                              </span>
                            </div>

                            <p className="tabular-nums text-[16px] font-semibold text-[#141413]">
                              {hasValidCurrencyPrice
                                ? formatCurrencyAmount(lineTotal, activeCurrency, locale)
                                : '—'}
                            </p>
                          </div>

                          {!isStockValid && (
                            <p className="text-[12px] text-[#7A3530]">{st.cart.stockWarning}</p>
                          )}
                          {!hasValidCurrencyPrice && (
                            <p className="text-[12px] text-[#7A3530]">
                              {locale === 'fa'
                                ? 'قیمت تومانی این فرش هنوز ثبت نشده است.'
                                : locale === 'ar'
                                  ? 'السعر بالدولار غير محدد لهذا المنتج.'
                                  : 'No USD price is configured for this carpet.'}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  }
                )}
              </ul>

              <button
                type="button"
                onClick={() => navigateTo({ page: 'shop' })}
                className="mt-6 min-h-[42px] cursor-pointer border border-[#D6D1C6] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#141413] hover:border-[#141413]"
              >
                {st.cart.continueShoppingLabel}
              </button>
            </div>

            <aside className="border border-[#D6D1C6] bg-[#FAF9F6] p-6 lg:col-span-4 lg:self-start">
              <h2 className="font-display text-[22px] text-[#141413]">
                {st.checkout.summaryHeading}
              </h2>
              <dl className="mt-5 space-y-3 border-b border-[#E5E1D8] pb-5 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.totalQuantityLabel}</dt>
                  <dd className="tabular-nums font-medium text-[#141413]">
                    {formatNumber(cartCount, locale)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.subtotalLabel}</dt>
                  <dd className="tabular-nums font-medium text-[#141413]">
                    {formatCurrencyAmount(cartSubtotal, activeCurrency, locale)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.shippingNoteLabel}</dt>
                  <dd className="text-[12px] text-[#58554F]">{st.cart.shippingValue}</dd>
                </div>
              </dl>
              <div className="mt-5 flex items-baseline justify-between">
                <span className="text-[14px] font-medium text-[#141413]">
                  {st.cart.finalTotalLabel}
                </span>
                <span className="tabular-nums text-[20px] font-semibold text-[#141413]">
                  {formatCurrencyAmount(cartSubtotal, activeCurrency, locale)}
                </span>
              </div>
              {!isCartPriceValid && (
                <p className="mt-3 text-[12px] text-[#7A3530]">
                  {tr(
                    locale,
                    'برای ادامه ثبت سفارش، اقلام فاقد قیمت تومانی را حذف کنید.',
                    'Remove items without a USD price to continue.',
                    'يرجى إزالة المنتجات التي ليس لها سعر بالدولار للمتابعة.'
                  )}
                </p>
              )}
              <button
                type="button"
                disabled={!canCheckout}
                onClick={() => navigateTo({ page: 'checkout' })}
                className="mt-6 min-h-[48px] w-full cursor-pointer border border-[#141413] bg-[#141413] text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-50"
              >
                {st.cart.proceedToCheckoutLabel}
              </button>
            </aside>
          </div>
        )}
      </Container>
    </section>
  );
}
