import { ArrowUp } from 'lucide-react';
import { SUPPORTED_LOCALES } from '../../i18n';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { navigateTo } from '../../utils/router';
import { BrandLogo } from '../ui/BrandLogo';
import { Container } from '../ui/Container';

export function Footer() {
  const { locale, setLocale, t } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer
      id="house"
      className="border-t border-[#1F1F21] bg-[#080808] text-[#F5F3EE]"
    >
      <Container className="py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <div className="flex flex-col items-start gap-5">
              <BrandLogo variant="full" sizeClassName="h-36 w-36" />
              <p className="max-w-sm text-[14px] leading-[1.8] text-[#B6B1A8]">
                {t.footer.tagline}
              </p>
            </div>
          </div>

          {/* Store Navigation */}
          <div className="lg:col-span-2">
            <h3 className="mb-4 text-[13px] font-medium text-[#F5F3EE]">
              {t.footer.navigationHeading}
            </h3>
            <ul className="space-y-3 text-[14px] text-[#B6B1A8]">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'shop' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.shop}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'home', anchor: 'collections' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {t.nav.collections}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'quote' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {t.nav.quote}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'about' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.about}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'home', anchor: 'contact' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {t.nav.contact}
                </button>
              </li>
            </ul>
          </div>

          {/* Customer Column */}
          <div className="lg:col-span-2">
            <h3 className="mb-4 text-[13px] font-medium text-[#F5F3EE]">
              {st.nav.accountLabel}
            </h3>
            <ul className="space-y-3 text-[14px] text-[#B6B1A8]">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'account' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.accountLabel}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'orders' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.ordersLabel}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'track' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.trackOrder}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'wishlist' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.wishlistLabel}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'cart' })}
                  className="cursor-pointer transition-colors hover:text-[#F5F3EE]"
                >
                  {st.nav.cartLabel}
                </button>
              </li>
            </ul>
          </div>

          {/* Languages Column */}
          <div className="lg:col-span-2">
            <h3 className="mb-4 text-[13px] font-medium text-[#F5F3EE]">
              {t.footer.languagesHeading}
            </h3>
            <ul className="space-y-2 text-[14px]">
              {SUPPORTED_LOCALES.map((item) => {
                const isActive = item.code === locale;
                return (
                  <li key={item.code}>
                    <button
                      type="button"
                      onClick={() => setLocale(item.code)}
                      className={`min-h-[38px] cursor-pointer border-b pb-0.5 transition-colors ${
                        isActive
                          ? 'border-[#9C815D] text-[#F5F3EE]'
                          : 'border-transparent text-[#B6B1A8] hover:text-[#F5F3EE]'
                      }`}
                    >
                      {item.nativeName}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* House & Admin */}
          <div className="lg:col-span-2">
            <h3 className="mb-4 text-[13px] font-medium text-[#F5F3EE]">
              {t.footer.governanceHeading}
            </h3>
            <p className="text-[13px] leading-[1.8] text-[#B6B1A8]">
              {st.demoBanner.note}
            </p>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'admin' })}
              className="mt-5 cursor-pointer text-[12px] text-[#9E9990] underline underline-offset-4 transition-colors hover:text-[#F5F3EE]"
            >
              {t.nav.admin}
            </button>
          </div>
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-[#1F1F21] pt-6 sm:flex-row sm:items-center">
          <p className="text-[13px] text-[#9E9990]">{t.footer.copyright}</p>
          <button
            type="button"
            onClick={handleScrollTop}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-[13px] text-[#C8C3B9] transition-colors hover:text-[#F5F3EE]"
          >
            <span>{t.footer.scrollTopLabel}</span>
            <ArrowUp className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>
      </Container>
    </footer>
  );
}
