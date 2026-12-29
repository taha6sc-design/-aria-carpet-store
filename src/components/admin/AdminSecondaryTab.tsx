import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatAdminFirestoreError } from '../../lib/firebase';
import type { Order, OrderStatus, PaymentStatus } from '../../types/commerce';
import { formatCurrencyAmount, formatDateTime, formatNumber } from '../../utils/format';
import {
  deriveCustomersFromOrders,
  matchesCustomerSearch,
} from '../../utils/customerAggregation';
import { tr } from '../../utils/localization';
import { CustomerDetailDrawer } from './CustomerDetailDrawer';
import {
  CONFIRM_REQUIRED_ORDER_STATUSES,
  OrderDetailDrawer,
} from './OrderDetailDrawer';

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
  onUpdateOrderNotes?: (order: Order, adminNotes: string) => Promise<void>;
}

export function AdminSecondaryTab({
  tab,
  orders,
  ordersLoading,
  ordersError,
  onRefreshOrders,
  onUpdateOrderStatus,
  onUpdateOrderNotes,
}: AdminSecondaryTabProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  const [searchQuery, setSearchQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | Locale>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    order: Order;
    nextStatus: OrderStatus;
  } | null>(null);

  const [customerSearch, setCustomerSearch] = useState('');
  const [customerKindFilter, setCustomerKindFilter] = useState<'all' | 'account' | 'guest'>('all');
  const [customerLangFilter, setCustomerLangFilter] = useState<'all' | Locale>('all');
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(null);

  const confirmDialogRef = useRef<HTMLDivElement | null>(null);
  const confirmCancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseOrderDrawer = useCallback(() => {
    setSelectedOrderId(null);
  }, []);

  const handleCloseCustomerDrawer = useCallback(() => {
    setSelectedCustomerKey(null);
  }, []);

  const handleOpenOrderFromCustomer = useCallback((order: Order) => {
    setSelectedCustomerKey(null);
    setSelectedOrderId(order.id);
  }, []);

  const handleCloseConfirmDialog = useCallback(() => {
    setConfirmTarget(null);
  }, []);

  useDrawerA11y({
    isOpen: Boolean(confirmTarget),
    onClose: handleCloseConfirmDialog,
    containerRef: confirmDialogRef,
    initialFocusRef: confirmCancelBtnRef,
  });

  const selectedOrder = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) ?? null : null),
    [orders, selectedOrderId]
  );

  const allCustomers = useMemo(() => deriveCustomersFromOrders(orders), [orders]);

  const filteredCustomers = useMemo(() => {
    return allCustomers.filter((customer) => {
      if (customerKindFilter === 'account' && customer.identityKind !== 'account') return false;
      if (customerKindFilter === 'guest' && customer.identityKind === 'account') return false;
      if (customerLangFilter !== 'all' && !customer.locales.includes(customerLangFilter)) {
        return false;
      }
      return matchesCustomerSearch(customer, customerSearch);
    });
  }, [allCustomers, customerKindFilter, customerLangFilter, customerSearch]);

  const selectedCustomer = useMemo(
    () => (selectedCustomerKey ? allCustomers.find((c) => c.key === selectedCustomerKey) ?? null : null),
    [allCustomers, selectedCustomerKey]
  );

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
        order.id.toLowerCase().includes(q) ||
        customer.includes(q) ||
        order.phoneNumber.toLowerCase().includes(q) ||
        (order.email || '').toLowerCase().includes(q) ||
        (order.transactionRef || '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, langFilter, paymentFilter, orderStatusFilter]);

  const commitStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setBusyOrderId(order.id);
    setActionError(null);
    setActionSuccess(null);
    setConfirmTarget(null);
    try {
      await onUpdateOrderStatus(order, nextStatus);
      setActionSuccess(
        tr(
          locale,
          `وضعیت سفارش ${order.trackingCode || order.referenceNumber} به «${st.orders.statuses[nextStatus]}» تغییر کرد.`,
          `Order ${order.trackingCode || order.referenceNumber} updated to "${st.orders.statuses[nextStatus]}".`,
          `تم تحديث حالة الطلب ${order.trackingCode || order.referenceNumber} إلى «${st.orders.statuses[nextStatus]}».`
        )
      );
    } catch (err) {
      setActionError(
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در به‌روزرسانی وضعیت سفارش در Firestore.',
            'Failed to update order status in Firestore.',
            'تعذر تحديث حالة الطلب في Firestore.'
          )
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const requestStatusChange = (order: Order, nextStatus: OrderStatus) => {
    if (nextStatus === order.status) return;
    setActionError(null);
    setActionSuccess(null);
    if (CONFIRM_REQUIRED_ORDER_STATUSES.has(nextStatus)) {
      setConfirmTarget({ order, nextStatus });
      return;
    }
    void commitStatusChange(order, nextStatus);
  };

  const handleDrawerStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setBusyOrderId(order.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await onUpdateOrderStatus(order, nextStatus);
      setActionSuccess(
        tr(
          locale,
          `وضعیت سفارش ${order.trackingCode || order.referenceNumber} به «${st.orders.statuses[nextStatus]}» تغییر کرد.`,
          `Order ${order.trackingCode || order.referenceNumber} updated to "${st.orders.statuses[nextStatus]}".`,
          `تم تحديث حالة الطلب ${order.trackingCode || order.referenceNumber} إلى «${st.orders.statuses[nextStatus]}».`
        )
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSaveNotes = async (order: Order, adminNotes: string) => {
    if (!onUpdateOrderNotes) {
      throw new Error('ORDER_NOTES_HANDLER_UNAVAILABLE');
    }
    await onUpdateOrderNotes(order, adminNotes);
    setActionSuccess(
      tr(
        locale,
        `یادداشت داخلی سفارش ${order.trackingCode || order.referenceNumber} ذخیره شد.`,
        `Internal admin note saved for ${order.trackingCode || order.referenceNumber}.`,
        `تم حفظ الملاحظة الداخلية للطلب ${order.trackingCode || order.referenceNumber}.`
      )
    );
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

        {(actionError || (ordersError && orders.length > 0)) && (
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-3 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionError || ordersError}</span>
            </div>
            {ordersError && !actionError && (
              <button
                type="button"
                disabled={ordersLoading}
                onClick={() => void onRefreshOrders()}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#7A3530] bg-[#FAF9F6] px-3 text-[12px] font-medium text-[#7A3530] hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
                <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة المحاولة')}</span>
              </button>
            )}
          </div>
        )}

        {actionSuccess && !actionError && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 border border-[#B9CBBF] bg-[#F2F7F3] px-4 py-3 text-[13px] text-[#29432F]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{actionSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionSuccess(null)}
              className="cursor-pointer text-[12px] underline underline-offset-2 hover:text-[#141413]"
            >
              {tr(locale, 'بستن', 'Dismiss', 'إخفاء')}
            </button>
          </div>
        )}

        {/* Orders Filter Bar (Mobile-friendly stacked grid, desktop flex) */}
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
                'جست‌وجوی کد پیگیری، نام، شماره، ایمیل یا شناسه تراکنش...',
                'Search tracking code, customer, phone, email, or RefID...',
                'البحث برمز التتبع، العميل، الهاتف، البريد، أو مرجع المعاملة...'
              )}
              className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] py-2 ps-10 pe-3 text-[13px] text-[#141413] placeholder:text-[#7A7368] focus:border-[#9C815D] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center">
            <select
              aria-label={tr(locale, 'فیلتر زبان سفارش', 'Filter by order language', 'تصفية حسب لغة الطلب')}
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value as 'all' | Locale)}
              className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none lg:w-auto"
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
              className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none lg:w-auto"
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
              className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none lg:w-auto"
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

            <span className="tabular-nums text-[12px] text-[#58554F] sm:col-span-3 lg:col-span-1">
              {tr(locale, 'تعداد:', 'Count:', 'العدد:')} {formatNumber(filteredOrders.length, locale)}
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
        ) : ordersError && orders.length === 0 ? (
          <div
            role="alert"
            className="border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-12 text-center text-[#7A3530]"
          >
            <AlertCircle className="mx-auto h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
            <h3 className="mt-3 text-[18px] font-semibold">
              {tr(
                locale,
                'خطا در بارگذاری سفارش‌ها',
                'Failed to load orders',
                'تعذر تحميل الطلبات'
              )}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-[13px] leading-[1.8] text-[#5C3A37]">
              {ordersError}
            </p>
            <button
              type="button"
              disabled={ordersLoading}
              onClick={() => void onRefreshOrders()}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${ordersLoading ? 'animate-spin' : ''}`} />
              <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
            </button>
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
          <>
            {/* Mobile Card View (< md) */}
            <div className="space-y-3 md:hidden" data-testid="orders-mobile-cards">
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
                const hasNotes = Boolean(order.adminNotes?.trim());

                return (
                  <article
                    key={order.id}
                    className="space-y-3 border border-[#D6D1C6] bg-[#FAF9F6] p-4 text-[13px]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5E1D8] pb-2.5">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className="cursor-pointer font-mono text-[12px] font-semibold text-[#141413] underline decoration-[#9C815D]/60 underline-offset-2"
                        >
                          <span dir="ltr">{order.trackingCode || order.referenceNumber}</span>
                        </button>
                        {order.transactionRef && (
                          <p dir="ltr" className="mt-0.5 text-start font-mono text-[11px] text-[#29432F]">
                            Ref: {order.transactionRef}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {hasNotes && (
                          <span
                            title={tr(locale, 'دارای یادداشت داخلی مدیر', 'Has admin notes', 'يتضمن ملاحظة داخلية')}
                            className="inline-flex items-center gap-1 border border-[#9C815D]/50 bg-[#FBF7EF] px-1.5 py-0.5 text-[10px] font-medium text-[#6B5335]"
                          >
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>{tr(locale, 'یادداشت', 'Note', 'ملاحظة')}</span>
                          </span>
                        )}
                        <span
                          className={`inline-block border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${PAYMENT_STATUS_BADGE[pStatus]}`}
                        >
                          {st.orders.paymentStatuses[pStatus]}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                      <div>
                        <p className="font-medium text-[#141413]">
                          {order.customerFirstName} {order.customerLastName}
                        </p>
                        <p dir="ltr" className="text-start text-[#58554F]">
                          {order.phoneNumber}
                        </p>
                        <p className="text-[11px] text-[#6B655B]">
                          {order.country} / {order.city}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="tabular-nums text-[14px] font-semibold text-[#141413]">
                          {formatCurrencyAmount(lockedAmount, lockedCurrency, locale)}
                        </p>
                        <p className="text-[11px] uppercase text-[#58554F]">
                          {order.locale} · {lockedCurrency}
                        </p>
                        <p className="text-[11px] text-[#6B655B]">
                          {st.orders.paymentMethods[pMethod]}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B655B]">
                      <span>{formatDateTime(order.createdAt, locale)}</span>
                      <span className="tabular-nums">
                        {formatNumber(order.items.length, locale)}{' '}
                        {tr(locale, 'قلم', 'item(s)', 'منتج')}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                      <select
                        aria-label={st.adminTabs.updateStatusLabel}
                        disabled={busyOrderId === order.id}
                        value={order.status}
                        onChange={(e) =>
                          requestStatusChange(order, e.target.value as OrderStatus)
                        }
                        className="min-h-[42px] flex-1 border border-[#D6D1C6] bg-[#FFFFFF] px-3 py-1.5 text-[12px] focus:border-[#9C815D] focus:outline-none disabled:opacity-50"
                      >
                        {ALL_ORDER_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {st.orders.statuses[status]}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#FFFFFF] px-4 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        <span>{tr(locale, 'مشاهده جزئیات', 'View Details', 'عرض التفاصيل')}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden overflow-x-auto border border-[#D6D1C6] bg-[#FAF9F6] md:block">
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
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'جزئیات', 'Details', 'التفاصيل')}
                    </th>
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
                    const hasNotes = Boolean(order.adminNotes?.trim());

                    return (
                      <tr key={order.id} className="border-b border-[#E5E1D8] last:border-b-0">
                        <td dir="ltr" className="tabular-nums px-4 py-3 text-start font-mono text-[12px]">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="cursor-pointer text-start font-medium text-[#141413] underline decoration-[#9C815D]/60 underline-offset-2 hover:text-[#7B6343]"
                          >
                            {order.trackingCode || order.referenceNumber}
                          </button>
                          {order.transactionRef && (
                            <p className="mt-0.5 text-[11px] text-[#29432F]">
                              Ref: {order.transactionRef}
                            </p>
                          )}
                          {hasNotes && (
                            <p className="mt-1 inline-flex items-center gap-1 border border-[#9C815D]/40 bg-[#FBF7EF] px-1.5 py-0.5 font-sans text-[10px] font-medium text-[#6B5335]">
                              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>{tr(locale, 'یادداشت مدیر', 'Admin note', 'ملاحظة')}</span>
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
                            aria-label={st.adminTabs.updateStatusLabel}
                            disabled={busyOrderId === order.id}
                            value={order.status}
                            onChange={(e) =>
                              requestStatusChange(order, e.target.value as OrderStatus)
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
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#141413] whitespace-nowrap hover:border-[#141413]"
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                            <span>{tr(locale, 'جزئیات', 'Details', 'التفاصيل')}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Confirmation dialog before cancelling or returning an order from list/card view */}
        {confirmTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              onClick={handleCloseConfirmDialog}
              className="absolute inset-0 bg-black/60"
              aria-hidden="true"
            />
            <div
              ref={confirmDialogRef}
              role="alertdialog"
              aria-modal="true"
              aria-label={tr(locale, 'تأیید تغییر وضعیت سفارش', 'Confirm status change', 'تأكيد تغيير حالة الطلب')}
              className="relative z-10 w-full max-w-md space-y-4 border border-[#D6D1C6] bg-[#FAF9F6] p-6 text-[#141413]"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9C651D]" aria-hidden="true" />
                <div>
                  <h3 className="text-[16px] font-semibold text-[#141413]">
                    {tr(
                      locale,
                      `تأیید تغییر وضعیت به «${st.orders.statuses[confirmTarget.nextStatus]}»`,
                      `Confirm change to "${st.orders.statuses[confirmTarget.nextStatus]}"`,
                      `تأكيد التغيير إلى «${st.orders.statuses[confirmTarget.nextStatus]}»`
                    )}
                  </h3>
                  <p className="mt-2 text-[13px] leading-[1.8] text-[#58554F]">
                    {tr(
                      locale,
                      `آیا مطمئن هستید که می‌خواهید وضعیت سفارش ${confirmTarget.order.trackingCode || confirmTarget.order.referenceNumber} را به «${st.orders.statuses[confirmTarget.nextStatus]}» تغییر دهید؟ این تغییر در صفحه پیگیری مشتری نیز نمایش داده می‌شود.`,
                      `Are you sure you want to mark order ${confirmTarget.order.trackingCode || confirmTarget.order.referenceNumber} as "${st.orders.statuses[confirmTarget.nextStatus]}"? Public order tracking will also be updated.`,
                      `هل أنت متأكد من تغيير حالة الطلب ${confirmTarget.order.trackingCode || confirmTarget.order.referenceNumber} إلى «${st.orders.statuses[confirmTarget.nextStatus]}»؟ سيظهر ذلك في صفحة التتبع أيضاً.`
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                <button
                  ref={confirmCancelBtnRef}
                  type="button"
                  onClick={handleCloseConfirmDialog}
                  className="min-h-[40px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-4 text-[13px] font-medium text-[#141413] hover:border-[#141413]"
                >
                  {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                </button>
                <button
                  type="button"
                  disabled={busyOrderId === confirmTarget.order.id}
                  onClick={() => void commitStatusChange(confirmTarget.order, confirmTarget.nextStatus)}
                  className="min-h-[40px] cursor-pointer border border-[#7A3530] bg-[#7A3530] px-5 text-[13px] font-medium text-[#FAF9F6] hover:bg-[#612723] disabled:opacity-50"
                >
                  {tr(locale, 'تأیید و ثبت', 'Confirm Change', 'تأكيد وحفظ')}
                </button>
              </div>
            </div>
          </div>
        )}

        <OrderDetailDrawer
          order={selectedOrder}
          statusBusy={Boolean(selectedOrder && busyOrderId === selectedOrder.id)}
          onClose={handleCloseOrderDrawer}
          onUpdateOrderStatus={handleDrawerStatusChange}
          onUpdateOrderNotes={handleSaveNotes}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-semibold text-[#141413]">
            {tr(locale, 'مدیریت مشتریان', 'Customer Management', 'إدارة العملاء')}
          </h2>
          <p className="mt-1 text-[13px] text-[#58554F]">
            {tr(
              locale,
              'فهرست مشتریان بر اساس سفارش‌های واقعی ثبت‌شده در پایگاه داده استخراج می‌شود.',
              'Customer directory aggregated from recorded orders in the database.',
              'تُستخرج قائمة العملاء من الطلبات الفعلية المسجلة في قاعدة البيانات.'
            )}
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

      {/* Honest data-source notice */}
      <div
        role="note"
        className="flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[12px] leading-[1.8] text-[#3F392F]"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
        <p>
          {tr(
            locale,
            'توجه: در ساختار فعلی دیتابیس، مجموعه مستقل profiles ذخیره نمی‌شود؛ بنابراین این فهرست فقط از سفارش‌های واقعی (orders) استخراج می‌شود. کاربرانی که هنوز سفارشی ثبت نکرده‌اند و تاریخ ثبت‌نام حساب در دسترس نیستند و به‌عنوان داده قطعی نمایش داده نمی‌شوند.',
            'Note: The current Firestore schema does not include a standalone profiles collection. This list is derived strictly from recorded orders—users with no orders and account signup dates are not yet stored and are not fabricated.',
            'ملاحظة: لا يتضمن هيكل قاعدة البيانات الحالي مجموعة profiles مستقلة؛ لذلك تُستخرج هذه القائمة من الطلبات الفعلية فقط ولا تتوفر تواريخ تسجيل الحسابات أو المستخدمون بدون طلبات.'
          )}
        </p>
      </div>

      {ordersError && orders.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{ordersError}</span>
          </div>
          <button
            type="button"
            disabled={ordersLoading}
            onClick={() => void onRefreshOrders()}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#7A3530] bg-[#FAF9F6] px-3 text-[12px] font-medium text-[#7A3530] hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
            <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة المحاولة')}</span>
          </button>
        </div>
      )}

      {actionSuccess && !actionError && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border border-[#B9CBBF] bg-[#F2F7F3] px-4 py-3 text-[13px] text-[#29432F]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="cursor-pointer text-[12px] underline underline-offset-2 hover:text-[#141413]"
          >
            {tr(locale, 'بستن', 'Dismiss', 'إخفاء')}
          </button>
        </div>
      )}

      {/* Search & Filters (Responsive) */}
      <div className="flex flex-col gap-3 border-y border-[#D6D1C6] py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B655B]"
            strokeWidth={1.6}
            aria-hidden="true"
          />
          <input
            type="search"
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder={tr(
              locale,
              'جست‌وجوی نام، شماره تلفن، ایمیل یا کد پیگیری...',
              'Search name, phone, email, or tracking code...',
              'البحث بالاسم، الهاتف، البريد، أو رمز التتبع...'
            )}
            className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] py-2 ps-10 pe-3 text-[13px] text-[#141413] placeholder:text-[#7A7368] focus:border-[#9C815D] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
          <select
            aria-label={tr(locale, 'فیلتر نوع مشتری', 'Filter by customer type', 'تصفية حسب نوع العميل')}
            value={customerKindFilter}
            onChange={(e) => setCustomerKindFilter(e.target.value as 'all' | 'account' | 'guest')}
            className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none lg:w-auto"
          >
            <option value="all">{tr(locale, 'همه مشتریان', 'All customers', 'جميع العملاء')}</option>
            <option value="account">{tr(locale, 'کاربر عضو (دارای UID)', 'Registered accounts', 'حسابات مسجلة')}</option>
            <option value="guest">{tr(locale, 'مهمان (بدون حساب)', 'Guest orders', 'طلبات الزوار')}</option>
          </select>

          <select
            aria-label={tr(locale, 'فیلتر زبان مشتری', 'Filter by customer language', 'تصفية حسب لغة العميل')}
            value={customerLangFilter}
            onChange={(e) => setCustomerLangFilter(e.target.value as 'all' | Locale)}
            className="min-h-[44px] w-full border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none lg:w-auto"
          >
            <option value="all">{tr(locale, 'همه زبان‌ها', 'All languages', 'جميع اللغات')}</option>
            <option value="fa">{tr(locale, 'فارسی', 'Persian', 'الفارسية')}</option>
            <option value="en">{tr(locale, 'انگلیسی', 'English', 'الإنجليزية')}</option>
            <option value="ar">{tr(locale, 'عربی', 'Arabic', 'العربية')}</option>
          </select>

          <span className="tabular-nums text-[12px] text-[#58554F] sm:col-span-2 lg:col-span-1">
            {tr(locale, 'تعداد:', 'Count:', 'العدد:')} {formatNumber(filteredCustomers.length, locale)}
          </span>
        </div>
      </div>

      {ordersLoading ? (
        <div className="flex items-center gap-3 py-12 text-[14px] text-[#58554F]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" />
          <span>
            {tr(
              locale,
              'در حال بارگذاری اطلاعات مشتریان از سفارش‌ها...',
              'Loading customer records from orders...',
              'جارٍ تحميل بيانات العملاء من الطلبات...'
            )}
          </span>
        </div>
      ) : ordersError && orders.length === 0 ? (
        <div
          role="alert"
          className="border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-12 text-center text-[#7A3530]"
        >
          <AlertCircle className="mx-auto h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
          <h3 className="mt-3 text-[18px] font-semibold">
            {tr(
              locale,
              'خطا در دریافت اطلاعات مشتریان',
              'Failed to load customer records',
              'تعذر تحميل بيانات العملاء'
            )}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-[1.8] text-[#5C3A37]">
            {ordersError}
          </p>
          <button
            type="button"
            disabled={ordersLoading}
            onClick={() => void onRefreshOrders()}
            className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${ordersLoading ? 'animate-spin' : ''}`} />
            <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
          </button>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-12 text-center text-[14px] text-[#58554F]">
          {allCustomers.length === 0
            ? tr(
                locale,
                'هنوز هیچ مشتری در سفارش‌های ثبت‌شده وجود ندارد.',
                'No customers found in recorded orders yet.',
                'لا يوجد عملاء في الطلبات المسجلة بعد.'
              )
            : tr(
                locale,
                'مشتری با این جست‌وجو یا فیلتر یافت نشد.',
                'No customers match your search or filters.',
                'لا يوجد عملاء مطابقون للبحث أو المرشحات.'
              )}
        </div>
      ) : (
        <>
          {/* Mobile Card View (< md) */}
          <div className="space-y-3 md:hidden" data-testid="customers-mobile-cards">
            {filteredCustomers.map((customer) => (
              <article
                key={customer.key}
                className="space-y-3 border border-[#D6D1C6] bg-[#FAF9F6] p-4 text-[13px]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5E1D8] pb-2.5">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerKey(customer.key)}
                      className="cursor-pointer text-start font-semibold text-[#141413] underline decoration-[#9C815D]/60 underline-offset-2"
                    >
                      {customer.fullName || tr(locale, 'ثبت نشده', 'Not provided', 'غير متوفر')}
                    </button>
                    <p dir="ltr" className="mt-0.5 text-start font-mono text-[12px] text-[#58554F]">
                      {customer.phoneNumber || tr(locale, 'بدون شماره', 'No phone', 'بدون هاتف')}
                    </p>
                    {customer.email && (
                      <p dir="ltr" className="mt-0.5 break-all text-start text-[11px] text-[#6B655B]">
                        {customer.email}
                      </p>
                    )}
                  </div>
                  <span
                    className={`border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                      customer.identityKind === 'account'
                        ? 'border-[#4D6B53]/50 bg-[#EFF5F0] text-[#29432F]'
                        : 'border-[#9C815D]/50 bg-[#FBF7EF] text-[#6B5335]'
                    }`}
                  >
                    {customer.identityKind === 'account'
                      ? tr(locale, 'کاربر عضو', 'Account', 'حساب')
                      : tr(locale, 'مهمان', 'Guest', 'زائر')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                  <div>
                    <p className="text-[11px] text-[#6B655B]">
                      {tr(locale, 'تعداد سفارش‌ها', 'Orders', 'الطلبات')}
                    </p>
                    <p className="tabular-nums font-semibold text-[#141413]">
                      {formatNumber(customer.orderCount, locale)}
                    </p>
                  </div>
                  <div className="text-end">
                    <p className="text-[11px] text-[#6B655B]">
                      {tr(locale, 'مجموع خرید (مجزا)', 'Totals (by currency)', 'الإجمالي')}
                    </p>
                    {customer.irtOrderCount > 0 && (
                      <p className="tabular-nums font-semibold text-[#141413]">
                        {formatCurrencyAmount(customer.totalIrt, 'IRT', locale)}
                      </p>
                    )}
                    {customer.usdOrderCount > 0 && (
                      <p className="tabular-nums font-semibold text-[#141413]">
                        {formatCurrencyAmount(customer.totalUsd, 'USD', locale)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B655B]">
                  <span>
                    {tr(locale, 'آخرین سفارش:', 'Latest:', 'آخر طلب:')}{' '}
                    {formatDateTime(customer.lastOrderAt, locale)}
                  </span>
                  <span className="uppercase">{customer.locales.join(' · ')}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCustomerKey(customer.key)}
                  className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#FFFFFF] px-4 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
                >
                  <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  <span>{tr(locale, 'مشاهده جزئیات مشتری', 'View Customer Details', 'عرض تفاصيل العميل')}</span>
                </button>
              </article>
            ))}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden overflow-x-auto border border-[#D6D1C6] bg-[#FAF9F6] md:block">
            <table className="w-full border-collapse text-start text-[13px]">
              <thead>
                <tr className="border-b border-[#D6D1C6] bg-[#ECE9E2]/60 text-[#4F4B44]">
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'مشتری', 'Customer', 'العميل')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'اطلاعات تماس', 'Contact', 'التواصل')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'نوع / زبان', 'Type / Locale', 'النوع / اللغة')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'تعداد سفارش', 'Orders', 'الطلبات')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'مجموع خریدهای ثبت‌شده', 'Recorded Totals', 'إجمالي المشتريات')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'آخرین سفارش', 'Latest Order', 'آخر طلب')}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">
                    {tr(locale, 'جزئیات', 'Details', 'التفاصيل')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.key} className="border-b border-[#E5E1D8] last:border-b-0">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomerKey(customer.key)}
                        className="cursor-pointer text-start font-medium text-[#141413] underline decoration-[#9C815D]/60 underline-offset-2 hover:text-[#7B6343]"
                      >
                        {customer.fullName || tr(locale, 'ثبت نشده', 'Not provided', 'غير متوفر')}
                      </button>
                      {(customer.country || customer.city) && (
                        <p className="mt-0.5 text-[11px] text-[#6B655B]">
                          {[customer.country, customer.city].filter(Boolean).join(' / ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[12px]">
                      <p dir="ltr" className="text-start font-mono text-[#141413]">
                        {customer.phoneNumber || tr(locale, 'ثبت نشده', 'Not provided', 'غير متوفر')}
                      </p>
                      {customer.email && (
                        <p dir="ltr" className="mt-0.5 break-all text-start text-[11px] text-[#58554F]">
                          {customer.email}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[12px]">
                      <span
                        className={`inline-block border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                          customer.identityKind === 'account'
                            ? 'border-[#4D6B53]/50 bg-[#EFF5F0] text-[#29432F]'
                            : 'border-[#9C815D]/50 bg-[#FBF7EF] text-[#6B5335]'
                        }`}
                      >
                        {customer.identityKind === 'account'
                          ? tr(locale, 'کاربر عضو', 'Account', 'حساب')
                          : tr(locale, 'مهمان', 'Guest', 'زائر')}
                      </span>
                      <p className="mt-1 text-[11px] uppercase text-[#6B655B]">
                        {customer.locales.join(' · ')}
                      </p>
                    </td>
                    <td className="tabular-nums px-4 py-3 font-medium text-[#141413]">
                      {formatNumber(customer.orderCount, locale)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-[12px] font-medium text-[#141413]">
                      {customer.irtOrderCount > 0 && (
                        <p>{formatCurrencyAmount(customer.totalIrt, 'IRT', locale)}</p>
                      )}
                      {customer.usdOrderCount > 0 && (
                        <p className={customer.irtOrderCount > 0 ? 'mt-0.5' : ''}>
                          {formatCurrencyAmount(customer.totalUsd, 'USD', locale)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[12px] text-[#58554F]">
                      {formatDateTime(customer.lastOrderAt, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomerKey(customer.key)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#141413] whitespace-nowrap hover:border-[#141413]"
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                        <span>{tr(locale, 'جزئیات', 'Details', 'التفاصيل')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <CustomerDetailDrawer
        customer={selectedCustomer}
        onClose={handleCloseCustomerDrawer}
        onOpenOrderDetails={handleOpenOrderFromCustomer}
      />

      <OrderDetailDrawer
        order={selectedOrder}
        statusBusy={Boolean(selectedOrder && busyOrderId === selectedOrder.id)}
        onClose={handleCloseOrderDrawer}
        onUpdateOrderStatus={handleDrawerStatusChange}
        onUpdateOrderNotes={handleSaveNotes}
      />
    </div>
  );
}
