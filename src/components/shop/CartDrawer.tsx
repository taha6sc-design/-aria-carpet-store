import { useRef } from 'react';
import { ImageOff, Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatCurrencyAmount, formatNumber, getLocalizedText } from '../../utils/format';
import { navigateTo } from '../../utils/router';

export function CartDrawer() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    activeCurrency,
    isCartOpen,
    isCartStockValid,
    isCartPriceValid,
    closeCart,
    updateCartQuantity,
    removeFromCart,
  } = useStore();

  const drawerRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useDrawerA11y({
    isOpen: isCartOpen,
    onClose: closeCart,
    containerRef: drawerRef,
    initialFocusRef: closeRef,
  });

  const canCheckout = isCartStockValid && isCartPriceValid;

  return (
    <div
      inert={!isCartOpen}
      aria-hidden={!isCartOpen}
      className={`fixed inset-0 z-50 ${isCartOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      <div
        onClick={closeCart}
        className={`absolute inset-0 bg-black/65 transition-opacity duration-200 ${
          isCartOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={st.cart.title}
        className={`absolute inset-y-0 end-0 flex w-full max-w-md flex-col border-s border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCartOpen ? 'translate-x-0' : 'ltr:translate-x-full rtl:-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#D6D1C6] px-6 py-5">
          <div>
            <h2 className="font-display text-[24px] text-[#141413]">{st.cart.title}</h2>
            <p className="tabular-nums text-[12px] text-[#6B655B]">
              {st.cart.totalQuantityLabel}: {formatNumber(cartCount, locale)}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={closeCart}
            aria-label={st.cart.closeCartLabel}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413]"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <h3 className="font-display text-[22px] text-[#141413]">{st.cart.emptyTitle}</h3>
              <p className="mt-2 max-w-xs text-[13px] text-[#58554F]">{st.cart.emptyDescription}</p>
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  navigateTo({ page: 'shop' });
                }}
                className="mt-6 min-h-[42px] cursor-pointer border border-[#141413] px-6 text-[13px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
              >
                {st.cart.continueShoppingLabel}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E1D8]">
              {cartItems.map(({ product, quantity, unitPrice, lineTotal, hasValidCurrencyPrice }) => {
                const title = getLocalizedText(product.name, locale, product.sku);
                return (
                  <li key={product.id} className="flex gap-4 py-4">
                    {product.mainImageUrl ? (
                      <img
                        src={product.mainImageUrl}
                        alt={title}
                        className="h-24 w-20 shrink-0 border border-[#D9D5CC] object-cover"
                      />
                    ) : (
                      <div className="flex h-24 w-20 shrink-0 items-center justify-center border border-[#D9D5CC] bg-[#ECE9E2] text-[#8A8377]">
                        <ImageOff className="h-5 w-5" strokeWidth={1.4} />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <a
                            href={`#/product/${encodeURIComponent(product.slug)}`}
                            onClick={(e) => {
                              e.preventDefault();
                              closeCart();
                              navigateTo({ page: 'product', slug: product.slug });
                            }}
                            className="truncate text-[14px] font-medium text-[#141413] hover:text-[#7B6343]"
                          >
                            {title}
                          </a>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            aria-label={`${st.cart.removeLabel}: ${title}`}
                            className="cursor-pointer p-1 text-[#6B655B] hover:text-[#7A3530]"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        </div>
                        <p
                          className={`tabular-nums mt-0.5 text-[12px] ${
                            hasValidCurrencyPrice ? 'text-[#6B655B]' : 'text-[#8D4B46]'
                          }`}
                        >
                          {formatCurrencyAmount(unitPrice, activeCurrency, locale)}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="flex items-center border border-[#D6D1C6] bg-[#FFFFFF]">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, quantity - 1)}
                            aria-label="-"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-[#ECE9E2]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="tabular-nums min-w-[2rem] text-center text-[12px] font-medium">
                            {formatNumber(quantity, locale)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, quantity + 1)}
                            disabled={quantity >= product.stockQuantity}
                            aria-label="+"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-[#ECE9E2] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="tabular-nums text-[13px] font-semibold text-[#141413]">
                          {hasValidCurrencyPrice
                            ? formatCurrencyAmount(lineTotal, activeCurrency, locale)
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="border-t border-[#D6D1C6] bg-[#F6F5F1] px-6 py-5">
            {!isCartStockValid && (
              <p className="mb-2 text-[12px] text-[#7A3530]">{st.cart.stockWarning}</p>
            )}
            {!isCartPriceValid && (
              <p className="mb-2 text-[12px] text-[#7A3530]">
                {locale === 'fa'
                  ? 'قیمت تومانی برخی از فرش‌های سبد خرید ثبت نشده است. لطفاً پیش از ادامه آن‌ها را حذف کنید.'
                  : locale === 'ar'
                    ? 'بعض المنتجات في السلة لا تحتوي على سعر بالدولار الأمريكي.'
                    : 'Some items in your cart do not have a USD price set. Please remove them to continue.'}
              </p>
            )}
            <div className="flex items-baseline justify-between text-[14px]">
              <span className="text-[#58554F]">{st.cart.subtotalLabel}</span>
              <span className="tabular-nums text-[17px] font-semibold text-[#141413]">
                {formatCurrencyAmount(cartSubtotal, activeCurrency, locale)}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-[1.6] text-[#6B655B]">{st.cart.demoPriceNote}</p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={!canCheckout}
                onClick={() => {
                  closeCart();
                  navigateTo({ page: 'checkout' });
                }}
                className="min-h-[46px] w-full cursor-pointer border border-[#141413] bg-[#141413] text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-50"
              >
                {st.cart.proceedToCheckoutLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  navigateTo({ page: 'cart' });
                }}
                className="min-h-[42px] w-full cursor-pointer border border-[#D6D1C6] bg-[#FAF9F6] text-[12px] font-medium text-[#141413] hover:border-[#141413]"
              >
                {st.cart.viewCartPageLabel}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
