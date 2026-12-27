import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatDateTime, formatDemoPrice, formatNumber } from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function OrdersPage() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { orders } = useStore();

  return (
    <section
      id="orders-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <SectionHeading
          kicker={st.orders.kicker}
          title={st.orders.title}
          description={st.orders.description}
          tone="light"
        />

        {orders.length === 0 ? (
          <div className="mt-10 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-center">
            <h2 className="font-display text-[24px] text-[#141413]">{st.orders.emptyTitle}</h2>
            <p className="mt-2 text-[14px] text-[#58554F]">{st.orders.emptyDescription}</p>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'shop' })}
              className="mt-7 min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6]"
            >
              {st.cart.continueShoppingLabel}
            </button>
          </div>
        ) : (
          <div className="mt-10 space-y-5">
            {orders.map((order) => (
              <article
                key={order.id}
                className="border border-[#D6D1C6] bg-[#FAF9F6] p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="tabular-nums font-mono text-[14px] font-semibold">
                        {order.referenceNumber}
                      </span>
                      <span className="border border-[#D4C7B2] bg-[#EFECE5] px-2 py-0.5 text-[11px] text-[#5A472D]">
                        {st.orders.demoBadge}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#6B655B]">
                      {st.orders.dateLabel}: {formatDateTime(order.createdAt, locale)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="border border-[#9C815D] bg-[#EFECE5] px-3 py-1 text-[12px] font-medium text-[#5E492D]">
                      {st.orders.statuses[order.status]}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateTo({ page: 'track', ref: order.referenceNumber })}
                      className="min-h-[38px] cursor-pointer border border-[#141413] px-4 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
                    >
                      {st.orders.trackActionLabel}
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-[13px]">
                  <p className="text-[#4F4B44]">
                    {st.orders.itemsLabel}:{' '}
                    <strong className="tabular-nums text-[#141413]">
                      {formatNumber(
                        order.items.reduce((s, item) => s + item.quantity, 0),
                        locale
                      )}
                    </strong>
                    {' · '}
                    {order.items.map((item) => item.productName[locale]).join('، ')}
                  </p>
                  <p className="tabular-nums text-[15px] font-semibold text-[#141413]">
                    {st.orders.totalLabel}: {formatDemoPrice(order.totalUsd, locale)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
