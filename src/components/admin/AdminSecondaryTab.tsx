import { useMemo, useState } from 'react';
import { AlertCircle, Info, Loader2, RefreshCw, Search } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import type { Order, OrderStatus, PaymentStatus } from '../../types/commerce';
import { formatCurrencyAmount, formatDateTime, formatNumber } from '../../utils/format';
import { tr } from '../../utils/localization';

export type AdminTabKey =
  | 'quotes'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'content';

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'pending_confirmation',
  'pending_review',
  'under_review',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

const ALL_PAYMENT_STATUSES: PaymentStatus[] = ['paid', 'unpaid', 'failed', 'not_required'];

const PAYMENT_STATUS_BADGE: Record<PaymentStatus, string> = {
  paid: 'border-[#4D6B53] bg-[#4D6B53]/12 text-[#29432F]',
  unpaid: 'border-[#9C815D] bg-[#9C815D]/12 text-[#5E492D]',
  failed: 'border-[#8D4B46] bg-[#8D4B46]/10 text-[#6B2F2B]',
  not_required: 'border-[#5F6F7E] bg-[#5F6F7E]/10 text-[#2E3F4E]',
};

interface AdminSecondaryTabProps {
  tab: Exclude<AdminTabKey, 'quotes' | 'products' | 'categories' | 'content'>;
  orders: Order[];
  ordersLoading: boolean;
  ordersError: string | null;
  onRefreshOrders: () => Promise<void>;
  onUpdateOrderStatus: (order: Order, status: OrderStatus) => Promise<void>;
}

export function AdminSecondaryTab({
  tab,
  orders,
  ordersLoading,
  ordersError,
  onRefreshOrders,
  onUpdateOrderStatus,
}: AdminSecondaryTabProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  const [searchQuery, setSearchQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | Locale>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (langFilter !== 'all' && order.locale !== langFilter) return false;
      const pStatus: PaymentStatus = order.paymentStatus ?? 'unpaid';
      if (paymentFilter !== 'all' && pStatus !== paymentFilter) return false;
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) return false;
      if (!q) return true;
      const code = (order.trackingCode || order.referenceNumber || '').toLowerCase();
      const customer = `${order.customerFirstName} ${order.customerLastName}`.toLowerCase();
      return (
        code.includes(q) ||
        customer.includes(q) ||
        order.phoneNumber.toLowerCase().includes(q) ||
        (order.transactionRef || '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, langFilter, paymentFilter, orderStatusFilter]);

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setBusyOrderId(order.id);
    setActionError(null);
    try {
      await onUpdateOrderStatus(order, nextStatus);
    } catch {
      setActionError(
        tr(
          locale,
          'خطا در به‌روزرسانی وضعیت سفارش در Firestore.',
          'Failed to update order status in Firestore.',
          'تعذر تحديث حالة الطلب في Firestore.'
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  if (tab === 'orders') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold text-[#141413]">
              {tr(locale, 'مدیریت سفارش‌ها', 'Order Management', 'إدارة الطلبات')}
            </h2>
            <p className="mt-1 text-[13px] text-[#58554F]">
              {st.adminTabs.demoNoticeOrders}
            </p>
          </div>
          <button
            type="button"
            disabled={ordersLoading}
            onClick={() => void onRefreshOrders()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#D6D1C6] bg-[#FAF9F6] px-4 text-[13px] font-medium text-[#141413] hover:border-[#141413] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${ordersLoading ? 'animate-spin' : ''}`} />
            <span>{tr(locale, 'به‌روزرسانی', 'Refresh', 'تحديث')}</span>
          </button>
        </div>

        {(ordersError || actionError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError || ordersError}</span>
          </div>
        )}

        {/* Orders Filter Bar */}
        <div className="flex flex-col gap-3 border-y border-[#D6D1C6] py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B655B]"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(
                locale,
                'جست‌وجوی کد پیگیری، نام، شماره یا شناسه تراکنش...',
                'Search tracking code, customer, phone, or RefID...',
                'البحث برمز التتبع، العميل، الهاتف، أو مرجع المعاملة...'
              )}
              className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] py-2 ps-10 pe-3 text-[13px] text-[#141413] placeholder:text-[#7A7368] focus:border-[#9C815D] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label={tr(locale, 'فیلتر زبان سفارش', 'Filter by order language', 'تصفية حسب لغة الطلب')}
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value as 'all' | Locale)}
              className="min-h-[44px] border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
            >
              <option value="all">{tr(locale, 'همه زبان‌ها', 'All languages', 'جميع اللغات')}</option>
              <option value="fa">{tr(locale, 'فارسی (تومان / زرین‌پال)', 'Persian (IRT)', 'الفارسية (تومان)')}</option>
              <option value="en">{tr(locale, 'انگلیسی (دلار / ثبت تماس)', 'English (USD)', 'الإنجليزية (دولار)')}</option>
              <option value="ar">{tr(locale, 'عربی (دلار / ثبت تماس)', 'Arabic (USD)', 'العربية (دولار)')}</option>
            </select>

            <select
              aria-label={tr(locale, 'فیلتر وضعیت پرداخت', 'Filter by payment status', 'تصفية حسب حالة الدفع')}
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentStatus)}
              className="min-h-[44px] border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
            >
              <option value="all">
                {tr(locale, 'همه وضعیت‌های پرداخت', 'All payment statuses', 'جميع حالات الدفع')}
              </option>
              {ALL_PAYMENT_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {st.orders.paymentStatuses[ps]}
                </option>
              ))}
            </select>

            <select
              aria-label={tr(locale, 'فیلتر وضعیت سفارش', 'Filter by order status', 'تصفية حسب حالة الطلب')}
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
              className="min-h-[44px] border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
            >
              <option value="all">
                {tr(locale, 'همه وضعیت‌های سفارش', 'All order statuses', 'جميع حالات الطلب')}
              </option>
              {ALL_ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {st.orders.statuses[status]}
                </option>
              ))}
            </select>

            <span className="tabular-nums text-[12px] text-[#58554F]">
              {formatNumber(filteredOrders.length, locale)}
            </span>
          </div>
        </div>

        {ordersLoading ? (
          <div className="flex items-center gap-3 py-12 text-[14px] text-[#58554F]">
            <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" />
            <span>
              {tr(
                locale,
                'در حال بارگذاری سفارش‌ها از Firestore...',
                'Loading orders...',
                'جارٍ تحميل الطلبات...'
              )}
            </span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-12 text-center text-[14px] text-[#58554F]">
            {orders.length === 0
              ? st.orders.emptyTitle
              : tr(
                  locale,
                  'سفارشی با این فیلترها یافت نشد.',
                  'No orders match these filters.',
                  'لا توجد طلبات مطابقة لهذه المرشحات.'
                )}
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#D6D1C6] bg-[#FAF9F6]">
            <table className="w-full border-collapse text-start text-[13px]">
              <thead>
                <tr className="border-b border-[#D6D1C6] bg-[#ECE9E2]/60 text-[#4F4B44]">
                  <th className="px-4 py-3 text-start font-medium">{st.orders.referenceLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'زبان / روش', 'Locale / Method', 'اللغة / الطريقة')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">{st.checkout.customerHeading}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.orders.dateLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.orders.totalLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.orders.paymentStatusLabel}</th>
                  <th className="px-4 py-3 text-start font-medium">{st.adminTabs.updateStatusLabel}</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const lockedCurrency = order.currency || (order.locale === 'fa' ? 'IRT' : 'USD');
                  const lockedAmount =
                    typeof order.finalAmount === 'number' && order.finalAmount > 0
                      ? order.finalAmount
                      : lockedCurrency === 'IRT'
                        ? order.totalToman || 0
                        : order.totalUsd || 0;
                  const pStatus: PaymentStatus = order.paymentStatus ?? 'unpaid';
                  const pMethod =
                    order.paymentMethod || (order.locale === 'fa' ? 'zarinpal' : 'offline_contact');

                  return (
                    <tr key={order.id} className="border-b border-[#E5E1D8] last:border-b-0">
                      <td dir="ltr" className="tabular-nums px-4 py-3 text-start font-mono text-[12px]">
                        <p>{order.trackingCode || order.referenceNumber}</p>
                        {order.transactionRef && (
                          <p className="mt-0.5 text-[11px] text-[#29432F]">
                            Ref: {order.transactionRef}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[12px]">
                        <p className="font-medium uppercase text-[#141413]">
                          {order.locale} · {lockedCurrency}
                        </p>
                        <p className="text-[11px] text-[#6B655B]">
                          {st.orders.paymentMethods[pMethod]}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {order.customerFirstName} {order.customerLastName}
                        </p>
                        <p dir="ltr" className="text-start text-[12px] text-[#58554F]">
                          {order.phoneNumber}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B655B]">
                          {order.country} / {order.city}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#58554F]">
                        {formatDateTime(order.createdAt, locale)}
                      </td>
                      <td className="tabular-nums px-4 py-3 font-medium">
                        {formatCurrencyAmount(lockedAmount, lockedCurrency, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${PAYMENT_STATUS_BADGE[pStatus]}`}
                        >
                          {st.orders.paymentStatuses[pStatus]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          disabled={busyOrderId === order.id}
                          value={order.status}
                          onChange={(e) =>
                            void handleStatusChange(order, e.target.value as OrderStatus)
                          }
                          className="min-h-[38px] border border-[#D6D1C6] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] focus:border-[#9C815D] focus:outline-none disabled:opacity-50"
                        >
                          {ALL_ORDER_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {st.orders.statuses[status]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-8 text-[14px] leading-[1.85] text-[#4F4B44]">
      <div className="flex items-start gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#7B6343]" strokeWidth={1.6} />
        <p>{st.adminTabs.demoNoticeCustomers}</p>
      </div>
    </div>
  );
}
