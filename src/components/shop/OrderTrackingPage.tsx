import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Search,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import type { OrderStatus, OrderTracking, PaymentStatus } from '../../types/commerce';
import {
  formatCurrencyAmount,
  formatDateTime,
  formatNumber,
  getLocalizedText,
} from '../../utils/format';
import { tr } from '../../utils/localization';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

const TIMELINE_STEPS_ZARINPAL: OrderStatus[] = [
  'pending_confirmation',
  'under_review',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
];

const TIMELINE_STEPS_OFFLINE: OrderStatus[] = [
  'pending_review',
  'under_review',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
];

interface OrderTrackingPageProps {
  initialReference?: string;
  paymentStatus?: string;
}

export function OrderTrackingPage({ initialReference, paymentStatus }: OrderTrackingPageProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { findOrderTracking, orders, storeContact } = useStore();

  const [query, setQuery] = useState(initialReference ?? '');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<OrderTracking | null | undefined>(undefined);
  const [searchError, setSearchError] = useState<string | null>(null);

  const performLookup = useCallback(
    async (rawCode: string) => {
      const trimmed = rawCode.trim().toUpperCase();
      if (!trimmed) return;
      setSearching(true);
      setSearchError(null);
      try {
        const found = await findOrderTracking(trimmed);
        setResult(found);
      } catch {
        setResult(undefined);
        setSearchError(
          locale === 'fa'
            ? 'خطا در استعلام سفارش از سرور. لطفاً دوباره تلاش کنید.'
            : locale === 'ar'
              ? 'تعذر التحقق من الطلب حالياً. يرجى المحاولة لاحقاً.'
              : 'Unable to look up the order right now. Please try again.'
        );
      } finally {
        setSearching(false);
      }
    },
    [findOrderTracking, locale]
  );

  useEffect(() => {
    if (initialReference) {
      setQuery(initialReference);
      void performLookup(initialReference);
    }
  }, [initialReference, performLookup]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void performLookup(query);
  };

  const timelineSteps =
    result?.paymentMethod === 'offline_contact'
      ? TIMELINE_STEPS_OFFLINE
      : TIMELINE_STEPS_ZARINPAL;

  const activeStepIndex =
    result && result.status !== 'cancelled' && result.status !== 'returned'
      ? timelineSteps.indexOf(result.status)
      : -1;

  const lockedCurrency = result
    ? result.currency || (result.locale === 'fa' ? 'IRT' : 'USD')
    : 'USD';
  const pStatus: PaymentStatus = result?.paymentStatus ?? 'unpaid';
  const workingHours = getLocalizedText(storeContact.workingHours, locale);
  const hasRealContact = Boolean(
    storeContact.phone ||
      storeContact.whatsapp ||
      storeContact.telegram ||
      storeContact.email ||
      storeContact.instagram
  );

  return (
    <section
      id="track-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container className="max-w-3xl">
        <SectionHeading
          kicker={st.track.kicker}
          title={st.track.title}
          description={st.track.description}
          tone="light"
        />

        {paymentStatus === 'success' && (
          <div
            role="status"
            className="mt-6 flex items-start gap-2.5 border border-[#B9CBBF] bg-[#F2F7F3] px-4 py-3 text-[13px] text-[#29432F]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {tr(
                locale,
                'پرداخت شما توسط سرور و زرین‌پال بررسی و تأیید شد. وضعیت فعلی سفارش در ادامه نمایش داده می‌شود.',
                'Your payment verification completed. Current order status is shown below.',
                'تم التحقق من حالة الدفع. تظهر حالة الطلب الحالية أدناه.'
              )}
            </p>
          </div>
        )}

        {(paymentStatus === 'cancelled' || paymentStatus === 'failed' || paymentStatus === 'error') && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {tr(
                locale,
                'پرداخت تکمیل یا تأیید نشد. وضعیت واقعی سفارش شما از پایگاه داده در ادامه نمایش داده می‌شود.',
                'Payment was not completed or verified. Current order status is shown below.',
                'لم يكتمل الدفع أو لم يتم تأكيده. تظهر حالة الطلب الفعلية أدناه.'
              )}
            </p>
          </div>
        )}

        <div className="mt-6 flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[12px] text-[#3F392F]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} />
          <p>{st.track.demoStorageNote}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B655B]"
              strokeWidth={1.6}
            />
            <input
              type="text"
              dir="ltr"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={st.track.inputPlaceholder}
              className="min-h-[46px] w-full border border-[#D6D1C6] bg-[#FAF9F6] ps-10 pe-4 text-start font-mono text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium whitespace-nowrap text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
          >
            {searching && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{st.track.searchButtonLabel}</span>
          </button>
        </form>

        {searchError && (
          <p role="alert" className="mt-6 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-4 text-[13px] text-[#7A3530]">
            {searchError}
          </p>
        )}

        {result === null && !searching && (
          <p className="mt-6 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-4 text-[13px] text-[#7A3530]">
            {st.track.notFoundMessage}
          </p>
        )}

        {result && (
          <div className="mt-8 space-y-8 border border-[#D6D1C6] bg-[#FAF9F6] p-6 sm:p-8">
            {/* Public-safe tracking summary: deliberately omits customer name, phone, email, and address */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-5">
              <div>
                <p dir="ltr" className="tabular-nums font-mono text-[15px] font-semibold">
                  {result.trackingCode}
                </p>
                <p className="mt-1 text-[12px] text-[#6B655B]">
                  {formatDateTime(result.createdAt, locale)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-[#D6D1C6] bg-[#FFFFFF] px-3 py-1 text-[11px] font-medium text-[#141413]">
                  {st.orders.paymentStatuses[pStatus]}
                </span>
                <span className="border border-[#9C815D] bg-[#EFECE5] px-3 py-1 text-[12px] font-medium text-[#5E492D]">
                  {st.orders.statuses[result.status]}
                </span>
              </div>
            </div>

            <div>
              <h2 className="text-[13px] font-medium text-[#6B655B]">{st.track.timelineHeading}</h2>
              <ol className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {timelineSteps.map((step, idx) => {
                  const completed = activeStepIndex >= idx;
                  return (
                    <li
                      key={step}
                      className={`flex items-center gap-2 border px-3 py-2.5 text-[12px] ${
                        completed
                          ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                          : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#6B655B]'
                      }`}
                    >
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center border border-current">
                        {completed ? (
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        ) : (
                          <span className="tabular-nums text-[10px]">
                            {formatNumber(idx + 1, locale)}
                          </span>
                        )}
                      </span>
                      <span className="truncate">{st.orders.statuses[step]}</span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="border-t border-[#E5E1D8] pt-6">
              <h2 className="text-[13px] font-medium text-[#6B655B]">
                {st.track.orderDetailsHeading}
              </h2>
              <ul className="mt-3 divide-y divide-[#E5E1D8] text-[13px]">
                {result.itemsSummary.map((item, idx) => (
                  <li key={`${item.sku}-${idx}`} className="flex items-center justify-between gap-3 py-3">
                    <span>
                      {getLocalizedText(item.productName, locale, item.sku)} ({formatNumber(item.quantity, locale)})
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatCurrencyAmount(item.lineTotal, lockedCurrency, locale)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between border-t border-[#D6D1C6] pt-3 text-[15px] font-semibold">
                <span>{st.cart.finalTotalLabel}</span>
                <span className="tabular-nums">
                  {formatCurrencyAmount(result.finalAmount, lockedCurrency, locale)}
                </span>
              </div>
            </div>

            {result.paymentMethod === 'offline_contact' && (
              <div className="border border-[#D4C7B2] bg-[#EFECE5] p-4 text-[13px] text-[#3F392F]">
                <p className="font-semibold text-[#141413]">
                  {locale === 'ar'
                    ? 'بيانات التواصل مع المتجر'
                    : locale === 'fa'
                      ? 'اطلاعات تماس فروشگاه برای پیگیری'
                      : 'Store Contact Information'}
                </p>
                {hasRealContact ? (
                  <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2">
                    {storeContact.phone && (
                      <a dir="ltr" href={`tel:${storeContact.phone}`} className="inline-flex items-center gap-1.5 hover:underline">
                        <Phone className="h-3.5 w-3.5 text-[#7B6343]" />
                        <span>{storeContact.phone}</span>
                      </a>
                    )}
                    {storeContact.whatsapp && (
                      <span dir="ltr" className="inline-flex items-center gap-1.5">
                        <MessageCircle className="h-3.5 w-3.5 text-[#7B6343]" />
                        <span>WhatsApp: {storeContact.whatsapp}</span>
                      </span>
                    )}
                    {storeContact.telegram && (
                      <span dir="ltr" className="inline-flex items-center gap-1.5">
                        <MessageCircle className="h-3.5 w-3.5 text-[#7B6343]" />
                        <span>Telegram: {storeContact.telegram}</span>
                      </span>
                    )}
                    {storeContact.email && (
                      <a dir="ltr" href={`mailto:${storeContact.email}`} className="inline-flex items-center gap-1.5 hover:underline">
                        <Mail className="h-3.5 w-3.5 text-[#7B6343]" />
                        <span>{storeContact.email}</span>
                      </a>
                    )}
                    {storeContact.instagram && (
                      <span dir="ltr">Instagram: {storeContact.instagram}</span>
                    )}
                    {workingHours && (
                      <p className="w-full pt-1 text-[12px] text-[#58554F]">{workingHours}</p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[12px] text-[#58554F]">
                    {locale === 'ar'
                      ? 'لم يتم تسجيل بيانات التواصل الرسمية في لوحة الإدارة بعد.'
                      : locale === 'fa'
                        ? 'اطلاعات تماس رسمی فروشگاه هنوز در پنل مدیریت ثبت نشده است.'
                        : 'Official store contact details have not been configured in the admin panel yet.'}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {orders.length > 0 && result === undefined && !searching && (
          <div className="mt-10">
            <h2 className="text-[13px] font-medium text-[#6B655B]">
              {st.account.recentOrdersHeading}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {orders.slice(0, 5).map((order) => {
                const code = order.trackingCode || order.referenceNumber;
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => {
                      setQuery(code);
                      void performLookup(code);
                    }}
                    dir="ltr"
                    className="cursor-pointer border border-[#D6D1C6] bg-[#FAF9F6] px-3 py-2 font-mono text-[12px] text-[#141413] hover:border-[#9C815D]"
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
