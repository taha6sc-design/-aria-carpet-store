import { useRef } from 'react';
import {
  Calendar,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import type { DerivedCustomerRecord } from '../../utils/customerAggregation';
import type { Order, PaymentStatus } from '../../types/commerce';
import { formatCurrencyAmount, formatDateTime, formatNumber } from '../../utils/format';
import { tr } from '../../utils/localization';

const PAYMENT_STATUS_BADGE: Record<PaymentStatus, string> = {
  paid: 'border-[#4D6B53] bg-[#4D6B53]/12 text-[#29432F]',
  unpaid: 'border-[#9C815D] bg-[#9C815D]/12 text-[#5E492D]',
  failed: 'border-[#8D4B46] bg-[#8D4B46]/10 text-[#6B2F2B]',
  not_required: 'border-[#5F6F7E] bg-[#5F6F7E]/10 text-[#2E3F4E]',
};

function getLocaleName(code: Locale, uiLocale: Locale): string {
  if (code === 'fa') return tr(uiLocale, 'فارسی', 'Persian', 'الفارسية');
  if (code === 'en') return tr(uiLocale, 'انگلیسی', 'English', 'الإنجليزية');
  return tr(uiLocale, 'عربی', 'Arabic', 'العربية');
}

function getOrderLockedTotal(order: Order): { currency: 'IRT' | 'USD'; amount: number } {
  const currency = order.currency || (order.locale === 'fa' ? 'IRT' : 'USD');
  const amount =
    typeof order.finalAmount === 'number' && order.finalAmount > 0
      ? order.finalAmount
      : currency === 'IRT'
        ? order.totalToman || 0
        : order.totalUsd || 0;
  return { currency, amount };
}

export interface CustomerDetailDrawerProps {
  customer: DerivedCustomerRecord | null;
  onClose: () => void;
  onOpenOrderDetails: (order: Order) => void;
}

export function CustomerDetailDrawer({
  customer,
  onClose,
  onOpenOrderDetails,
}: CustomerDetailDrawerProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  const drawerRef = useRef<HTMLElement | null>(null);

  useDrawerA11y({
    isOpen: Boolean(customer),
    onClose,
    containerRef: drawerRef,
    initialFocusRef: drawerRef,
  });

  if (!customer) return null;

  const notProvided = tr(locale, 'ثبت نشده', 'Not provided', 'غير متوفر');
  const displayName = customer.fullName || notProvided;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-end">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={tr(locale, 'جزئیات مشتری', 'Customer Details', 'تفاصيل العميل')}
        className="relative z-10 flex h-full w-full max-w-2xl flex-col overflow-y-auto border-s border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] focus:outline-none"
      >
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-[#D6D1C6] bg-[#FAF9F6] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-[19px] font-semibold text-[#141413]">{displayName}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className={`border px-2 py-0.5 font-medium ${
                  customer.identityKind === 'account'
                    ? 'border-[#4D6B53]/50 bg-[#EFF5F0] text-[#29432F]'
                    : 'border-[#9C815D]/50 bg-[#FBF7EF] text-[#6B5335]'
                }`}
              >
                {customer.identityKind === 'account'
                  ? tr(locale, 'کاربر عضو (حساب کاربری)', 'Registered Account', 'حساب مسجل')
                  : customer.identityKind === 'guest_contact'
                    ? tr(locale, 'مشتری مهمان (گروه‌بندی‌شده با تماس)', 'Guest (grouped by contact)', 'زائر (مجمّع عبر التواصل)')
                    : tr(locale, 'سفارش مهمان تکی', 'Single guest order', 'طلب زائر منفرد')}
              </span>
              {customer.customerId && (
                <span dir="ltr" className="break-all font-mono text-[#6B655B]">
                  UID: {customer.customerId}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr(locale, 'بستن', 'Close', 'إغلاق')}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] text-[#141413] hover:border-[#141413]"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 space-y-6 p-5 sm:p-6">
          {/* Summary Metrics (Strict Currency Separation) */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="border border-[#D6D1C6] bg-[#FFFFFF] p-3.5">
              <p className="text-[11px] text-[#6B655B]">
                {tr(locale, 'تعداد سفارش‌ها', 'Total Orders', 'عدد الطلبات')}
              </p>
              <p className="mt-1 tabular-nums text-[20px] font-semibold text-[#141413]">
                {formatNumber(customer.orderCount, locale)}
              </p>
              {customer.cancelledOrReturnedCount > 0 && (
                <p className="mt-0.5 text-[10px] text-[#7A3530]">
                  {formatNumber(customer.cancelledOrReturnedCount, locale)}{' '}
                  {tr(locale, 'لغو/مرجوع', 'cancelled/returned', 'ملغى/مرتجع')}
                </p>
              )}
            </div>

            {customer.irtOrderCount > 0 && (
              <div className="border border-[#D6D1C6] bg-[#FFFFFF] p-3.5">
                <p className="text-[11px] text-[#6B655B]">
                  {tr(locale, 'مجموع سفارش‌های تومانی', 'Total (IRT Orders)', 'إجمالي الطلبات (تومان)')}
                </p>
                <p className="mt-1 tabular-nums text-[15px] font-semibold text-[#141413]">
                  {formatCurrencyAmount(customer.totalIrt, 'IRT', locale)}
                </p>
                <p className="mt-0.5 text-[10px] text-[#6B655B]">
                  {formatNumber(customer.irtOrderCount, locale)}{' '}
                  {tr(locale, 'سفارش تومانی', 'IRT order(s)', 'طلب بالتومان')}
                </p>
              </div>
            )}

            {customer.usdOrderCount > 0 && (
              <div className="border border-[#D6D1C6] bg-[#FFFFFF] p-3.5">
                <p className="text-[11px] text-[#6B655B]">
                  {tr(locale, 'مجموع سفارش‌های دلاری', 'Total (USD Orders)', 'إجمالي الطلبات (دولار)')}
                </p>
                <p className="mt-1 tabular-nums text-[15px] font-semibold text-[#141413]">
                  {formatCurrencyAmount(customer.totalUsd, 'USD', locale)}
                </p>
                <p className="mt-0.5 text-[10px] text-[#6B655B]">
                  {formatNumber(customer.usdOrderCount, locale)}{' '}
                  {tr(locale, 'سفارش دلاری', 'USD order(s)', 'طلب بالدولار')}
                </p>
              </div>
            )}
          </section>

          {/* Contact & Profile Info (Strictly honest about unavailable signup date) */}
          <section className="space-y-4 border border-[#D6D1C6] bg-[#FFFFFF] p-4 sm:p-5">
            <h3 className="flex items-center gap-2 border-b border-[#E5E1D8] pb-2.5 text-[14px] font-semibold text-[#141413]">
              <User className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
              <span>
                {tr(locale, 'اطلاعات تماس مشتری', 'Customer Contact Information', 'بيانات التواصل للعميل')}
              </span>
            </h3>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
              <div>
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <Phone className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'شماره تماس', 'Phone Number', 'رقم الهاتف')}</span>
                </dt>
                <dd dir="ltr" className="mt-0.5 text-start font-mono text-[#141413]">
                  {customer.phoneNumber || notProvided}
                </dd>
              </div>

              <div>
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <Mail className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'ایمیل', 'Email', 'البريد الإلكتروني')}</span>
                </dt>
                <dd dir="ltr" className="mt-0.5 break-all text-start text-[#141413]">
                  {customer.email || notProvided}
                </dd>
              </div>

              <div>
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'زبان مشتری', 'Customer Language(s)', 'لغة العميل')}</span>
                </dt>
                <dd className="mt-0.5 text-[#141413]">
                  {customer.locales.map((code) => getLocaleName(code, locale)).join('، ')}
                </dd>
              </div>

              <div>
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'تاریخ ثبت‌نام', 'Registration Date', 'تاريخ التسجيل')}</span>
                </dt>
                <dd className="mt-0.5 text-[12px] text-[#6B655B]">
                  {customer.registeredAt
                    ? formatDateTime(customer.registeredAt, locale)
                    : tr(
                        locale,
                        'در ساختار فعلی ثبت نشده است',
                        'Not stored in current schema',
                        'غير محفوظ في الهيكل الحالي'
                      )}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-[#6B655B]">
                  {tr(locale, 'تاریخ اولین سفارش', 'First Order', 'أول طلب')}
                </dt>
                <dd className="mt-0.5 tabular-nums text-[#141413]">
                  {formatDateTime(customer.firstOrderAt, locale)}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-[#6B655B]">
                  {tr(locale, 'تاریخ آخرین سفارش', 'Latest Order', 'آخر طلب')}
                </dt>
                <dd className="mt-0.5 tabular-nums text-[#141413]">
                  {formatDateTime(customer.lastOrderAt, locale)}
                </dd>
              </div>

              <div className="sm:col-span-2">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {tr(
                      locale,
                      'نشانی ثبت‌شده در آخرین سفارش',
                      'Address from Latest Order',
                      'العنوان في آخر طلب'
                    )}
                  </span>
                </dt>
                <dd className="mt-1 border border-[#ECE9E2] bg-[#FAF9F6] px-3 py-2 text-[13px] leading-[1.7] text-[#141413]">
                  {[customer.country, customer.city].filter(Boolean).join(' / ')}
                  {customer.deliveryAddress ? ` — ${customer.deliveryAddress}` : ''}
                  {customer.postalCode
                    ? ` (${tr(locale, 'کد پستی:', 'Postal:', 'الرمز:')} ${customer.postalCode})`
                    : ''}
                  {!customer.country && !customer.city && !customer.deliveryAddress && notProvided}
                </dd>
              </div>
            </dl>
          </section>

          {/* Customer's Orders List */}
          <section className="space-y-3 border border-[#D6D1C6] bg-[#FFFFFF] p-4 sm:p-5">
            <h3 className="flex items-center justify-between gap-2 border-b border-[#E5E1D8] pb-2.5 text-[14px] font-semibold text-[#141413]">
              <span className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
                <span>{tr(locale, 'فهرست سفارش‌های مشتری', 'Customer Orders', 'طلبات العميل')}</span>
              </span>
              <span className="tabular-nums text-[12px] font-normal text-[#58554F]">
                {formatNumber(customer.orders.length, locale)}
              </span>
            </h3>

            <ul className="divide-y divide-[#ECE9E2]">
              {customer.orders.map((order) => {
                const { currency, amount } = getOrderLockedTotal(order);
                const pStatus: PaymentStatus = order.paymentStatus ?? 'unpaid';
                const trackingCode = order.trackingCode || order.referenceNumber || order.id;

                return (
                  <li key={order.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p dir="ltr" className="text-start font-mono text-[12px] font-semibold text-[#141413]">
                          {trackingCode}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B655B]">
                          {formatDateTime(order.createdAt, locale)} · {getLocaleName(order.locale, locale)}
                        </p>
                      </div>
                      <p className="tabular-nums text-[13px] font-semibold text-[#141413]">
                        {formatCurrencyAmount(amount, currency, locale)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="border border-[#D6D1C6] bg-[#F6F5F1] px-2 py-0.5 font-medium text-[#3F3B34]">
                          {st.orders.statuses[order.status]}
                        </span>
                        <span
                          className={`border px-2 py-0.5 font-medium whitespace-nowrap ${PAYMENT_STATUS_BADGE[pStatus]}`}
                        >
                          {st.orders.paymentStatuses[pStatus]}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenOrderDetails(order)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-[#141413] bg-[#FAF9F6] px-3 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        <span>
                          {tr(locale, 'جزئیات سفارش', 'Open Order', 'عرض الطلب')}
                        </span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </aside>
    </div>
  );
}
