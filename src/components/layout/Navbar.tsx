import { useRef, useState } from 'react';
import { Heart, Menu, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { SUPPORTED_LOCALES } from '../../i18n';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import type { AppRoute } from '../../types/commerce';
import { formatNumber } from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { BrandLogo } from '../ui/BrandLogo';
import { Container } from '../ui/Container';

export function Navbar() {
  const { locale, setLocale, t } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { cartCount, wishlistIds, openCart } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);

  useDrawerA11y({
    isOpen: mobileOpen,
    onClose: () => setMobileOpen(false),
    containerRef: mobileDrawerRef,
    initialFocusRef: mobileCloseRef,
  });

  const navLinks: { label: string; route: AppRoute; bordered?: boolean }[] = [
    { label: st.nav.shop, route: { page: 'shop' } },
    { label: t.nav.collections, route: { page: 'home', anchor: 'collections' } },
    { label: t.nav.quote, route: { page: 'quote' } },
    { label: st.nav.about, route: { page: 'about' } },
    { label: t.nav.contact, route: { page: 'home', anchor: 'contact' }, bordered: true },
  ];

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    navigateTo(route);
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-16 border-b border-[#1E1E20] bg-[#080808]/95 backdrop-blur-md">
        <Container className="flex h-full items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Brand Lockup (preserved exact emblem crop) */}
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              handleNav({ page: 'home' });
            }}
            className="inline-flex shrink-0 items-center gap-3 whitespace-nowrap text-[#F5F3EE] transition-opacity duration-200 hover:opacity-85"
          >
            <BrandLogo variant="emblem" alt="" sizeClassName="h-9 w-9" />
            <span className="font-wordmark text-[15px] font-medium tracking-[0.22em]">
              ARIA CARPET
            </span>
          </a>

          {/* Zone 2: Desktop Navigation */}
          <nav
            aria-label={t.nav.primaryNavLabel}
            className="hidden items-center gap-5 xl:gap-7 lg:flex"
          >
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={
                  link.route.page === 'home' && link.route.anchor
                    ? `#${link.route.anchor}`
                    : `#/${link.route.page}`
                }
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(link.route);
                }}
                className={
                  link.bordered
                    ? 'inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap border border-[#3B3833] px-3.5 text-[13px] font-medium text-[#F5F3EE] transition-colors duration-200 hover:border-[#9C815D] hover:text-[#FFFFFF]'
                    : 'relative shrink-0 whitespace-nowrap py-1 text-[13px] text-[#C8C3B9] transition-colors duration-200 hover:text-[#F5F3EE] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-center after:scale-x-0 after:bg-[#9C815D] after:transition-transform after:duration-200 hover:after:scale-x-100'
                }
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: Store Actions + Locale Switcher + Mobile Menu */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => handleNav({ page: 'wishlist' })}
              aria-label={st.nav.wishlistLabel}
              className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#C8C3B9] transition-colors hover:text-[#F5F3EE]"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden="true" />
              {wishlistIds.length > 0 && (
                <span className="tabular-nums absolute end-1 top-1 flex h-4 min-w-[16px] items-center justify-center bg-[#9C815D] px-1 text-[10px] font-semibold text-[#080808]">
                  {formatNumber(wishlistIds.length, locale)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav({ page: 'account' })}
              aria-label={st.nav.accountLabel}
              className="hidden h-10 w-10 cursor-pointer items-center justify-center text-[#C8C3B9] transition-colors hover:text-[#F5F3EE] sm:inline-flex"
            >
              <User className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={openCart}
              aria-label={st.nav.cartLabel}
              className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-[#28282A] text-[#F5F3EE] transition-colors hover:border-[#9C815D]"
            >
              <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden="true" />
              {cartCount > 0 && (
                <span className="tabular-nums absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center bg-[#F5F3EE] px-1 text-[10px] font-semibold text-[#080808]">
                  {formatNumber(cartCount, locale)}
                </span>
              )}
            </button>

            <div
              role="group"
              aria-label={t.nav.languageLabel}
              className="ms-1 hidden items-center gap-0.5 border border-[#28282A] bg-[#101011] p-0.5 md:flex"
            >
              {SUPPORTED_LOCALES.map((item) => {
                const isActive = item.code === locale;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLocale(item.code)}
                    aria-pressed={isActive}
                    className={`min-h-[38px] min-w-[38px] cursor-pointer whitespace-nowrap px-2 text-[12px] font-medium transition-colors duration-200 ${
                      isActive
                        ? 'bg-[#F5F3EE] text-[#080808]'
                        : 'text-[#B6B1A8] hover:text-[#F5F3EE]'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t.nav.menuOpenLabel}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-drawer"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-[#28282A] text-[#F5F3EE] transition-colors duration-200 hover:border-[#9C815D] lg:hidden"
            >
              <Menu className="h-5 w-5" strokeWidth={1.6} />
            </button>
          </div>
        </Container>
      </header>

      {/* Mobile Navigation Drawer */}
      <div
        inert={!mobileOpen}
        aria-hidden={!mobileOpen}
        className={`fixed inset-0 z-50 lg:hidden ${
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className={`absolute inset-0 bg-black/75 transition-opacity duration-200 ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <aside
          ref={mobileDrawerRef}
          id="mobile-navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.primaryNavLabel}
          className={`absolute inset-y-0 end-0 flex w-full max-w-[340px] flex-col justify-between overflow-y-auto border-s border-[#232325] bg-[#0B0B0C] p-6 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            mobileOpen
              ? 'translate-x-0'
              : 'ltr:translate-x-full rtl:-translate-x-full'
          }`}
        >
          <div>
            <div className="flex items-center justify-between border-b border-[#222224] pb-5">
              <div className="flex items-center gap-3">
                <BrandLogo variant="emblem" alt="" sizeClassName="h-8 w-8" />
                <span className="font-wordmark text-[13px] font-medium tracking-[0.22em] text-[#F5F3EE]">
                  ARIA CARPET
                </span>
              </div>
              <button
                ref={mobileCloseRef}
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.nav.menuCloseLabel}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-[#28282A] text-[#F5F3EE] transition-colors hover:border-[#9C815D]"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>

            <nav aria-label={t.nav.primaryNavLabel} className="mt-4 flex flex-col">
              {navLinks.map((link) => (
                <button
                  key={link.label}
                  type="button"
                  onClick={() => handleNav(link.route)}
                  className="cursor-pointer border-b border-[#1D1D1F] py-3.5 text-start text-[15px] text-[#E6E2DA] transition-colors hover:text-[#9C815D]"
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNav({ page: 'account' })}
                className="cursor-pointer border-b border-[#1D1D1F] py-3.5 text-start text-[15px] text-[#E6E2DA] transition-colors hover:text-[#9C815D]"
              >
                {st.nav.accountLabel}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'orders' })}
                className="cursor-pointer border-b border-[#1D1D1F] py-3.5 text-start text-[15px] text-[#E6E2DA] transition-colors hover:text-[#9C815D]"
              >
                {st.nav.ordersLabel}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'track' })}
                className="cursor-pointer border-b border-[#1D1D1F] py-3.5 text-start text-[15px] text-[#E6E2DA] transition-colors hover:text-[#9C815D]"
              >
                {st.nav.trackOrder}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'wishlist' })}
                className="cursor-pointer border-b border-[#1D1D1F] py-3.5 text-start text-[15px] text-[#E6E2DA] transition-colors hover:text-[#9C815D]"
              >
                {st.nav.wishlistLabel}
              </button>
              <button
                type="button"
                onClick={() => handleNav({ page: 'cart' })}
                className="cursor-pointer border-b border-[#1D1D1F] py-3.5 text-start text-[15px] text-[#E6E2DA] transition-colors hover:text-[#9C815D]"
              >
                {st.nav.cartLabel} ({formatNumber(cartCount, locale)})
              </button>
            </nav>
          </div>

          <div className="mt-6 border-t border-[#222224] pt-5">
            <p className="mb-3 text-[12px] text-[#A8A39A]">{t.nav.languageLabel}</p>
            <div className="grid grid-cols-3 gap-2">
              {SUPPORTED_LOCALES.map((item) => {
                const isActive = item.code === locale;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setLocale(item.code);
                      setMobileOpen(false);
                    }}
                    className={`min-h-[44px] cursor-pointer border px-2 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'border-[#F5F3EE] bg-[#F5F3EE] text-[#080808]'
                        : 'border-[#28282A] bg-transparent text-[#C8C3B9] hover:border-[#9C815D]'
                    }`}
                  >
                    {item.nativeName}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
