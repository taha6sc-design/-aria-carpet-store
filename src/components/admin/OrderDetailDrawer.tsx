import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  Save,
  User,
  X,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatAdminFirestoreError } from '../../lib/firebase';
import { ORDER_ADMIN_NOTES_MAX } from '../../services/ordersService';
import type { CurrencyCode, Order, OrderItem, OrderStatus, PaymentStatus } from '../../types/commerce';
import { formatCurrencyAmount, formatDateTime, formatNumber } from '../../utils/format';
import { getAdminReferenceText, tr } from '../../utils/localization';

export const CONFIRM_REQUIRED_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'cancelled',
  'returned',
]);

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

const PAYMENT_STATUS_BADGE: Record<PaymentStatus, string> = {
  paid: 'border-[#4D6B53] bg-[#4D6B53]/12 text-[#29432F]',
  unpaid: 'border-[#9C815D] bg-[#9C815D]/12 text-[#5E492D]',
  failed: 'border-[#8D4B46] bg-[#8D4B46]/10 text-[#6B2F2B]',
  not_required: 'border-[#5F6F7E] bg-[#5F6F7E]/10 text-[#2E3F4E]',
};

function getOrderLocaleLabel(orderLocale: Locale, uiLocale: Locale): string {
  if (orderLocale === 'fa') return tr(uiLocale, 'فارسی (تومان)', 'Persian (IRT)', 'الفارسية (تومان)');
  if (orderLocale === 'en') return tr(uiLocale, 'انگلیسی (دلار)', 'English (USD)', 'الإنجليزية (دولار)');
  return tr(uiLocale, 'عربی (دلار)', 'Arabic (USD)', 'العربية (دولار)');
}

function resolveLockedOrderAmount(order: Order): { currency: CurrencyCode; subtotal: number; finalAmount: number } {
  const currency: CurrencyCode = order.currency || (order.locale === 'fa' ? 'IRT' : 'USD');
  const subtotal =
    typeof order.subtotal === 'number' && order.subtotal > 0
      ? order.subtotal
      : currency === 'IRT'
        ? order.subtotalToman || 0
        : order.subtotalUsd || 0;
  const finalAmount =
    typeof order.finalAmount === 'number' && order.finalAmount > 0
      ? order.finalAmount
      : currency === 'IRT'
        ? order.totalToman || subtotal
        : order.totalUsd || subtotal;
  return { currency, subtotal, finalAmount };
}

function resolveLockedItemPrices(item: OrderItem, currency: CurrencyCode): { unitPrice: number; lineTotal: number } {
  const unitPrice =
    typeof item.unitPrice === 'number' && item.unitPrice > 0
      ? item.unitPrice
      : currency === 'IRT'
        ? item.unitPriceToman || 0
        : item.unitPriceUsd || 0;
  const lineTotal =
    typeof item.lineTotal === 'number' && item.lineTotal > 0
      ? item.lineTotal
      : currency === 'IRT'
        ? item.lineTotalToman || unitPrice * item.quantity
        : item.lineTotalUsd || Number((unitPrice * item.quantity).toFixed(2));
  return { unitPrice, lineTotal };
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

export interface OrderDetailDrawerProps {
  order: Order | null;
  onClose: () => void;
  onUpdateOrderStatus: (order: Order, nextStatus: OrderStatus) => Promise<void>;
  onUpdateOrderNotes: (order: Order, adminNotes: string) => Promise<void>;
  statusBusy?: boolean;
}

export function OrderDetailDrawer({
  order,
  onClose,
  onUpdateOrderStatus,
  onUpdateOrderNotes,
  statusBusy = false,
}: OrderDetailDrawerProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  const drawerRef = useRef<HTMLElement | null>(null);

  const [draftNotes, setDraftNotes] = useState(() => order?.adminNotes ?? '');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesFeedback, setNotesFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Reset drafts & inline notices strictly when switching orders or closing
  useEffect(() => {
    setDraftNotes(order?.adminNotes ?? '');
    setNotesFeedback(null);
    setPendingStatus(null);
    setStatusFeedback(null);
  }, [order?.id]);

  // Keep draft synced after successful save when parent updates order.adminNotes
  const lastSavedNotesRef = useRef(order?.adminNotes ?? '');
  useEffect(() => {
    if (!order) {
      lastSavedNotesRef.current = '';
      return;
    }
    if (lastSavedNotesRef.current !== order.adminNotes) {
      lastSavedNotesRef.current = order.adminNotes;
      setDraftNotes(order.adminNotes);
    }
  }, [order, order?.adminNotes]);

  const handleClose = useCallback(() => {
    if (savingNotes || updatingStatus) return;
    onClose();
  }, [savingNotes, updatingStatus, onClose]);

  useDrawerA11y({
    isOpen: Boolean(order),
    onClose: handleClose,
    containerRef: drawerRef,
    initialFocusRef: drawerRef,
  });

  if (!order) return null;

  const isStatusBusy = statusBusy || updatingStatus;
  const { currency, subtotal, finalAmount } = resolveLockedOrderAmount(order);
  const pStatus: PaymentStatus = order.paymentStatus ?? 'unpaid';
  const pMethod = order.paymentMethod || (order.locale === 'fa' ? 'zarinpal' : 'offline_contact');
  const trimmedDraft = draftNotes.trim();
  const notesChanged = trimmedDraft !== (order.adminNotes ?? '').trim();
  const notesTooLong = trimmedDraft.length > ORDER_ADMIN_NOTES_MAX;
  const canSaveNotes = !savingNotes && notesChanged && !notesTooLong;

  const commitStatusChange = async (nextStatus: OrderStatus) => {
    setUpdatingStatus(true);
    setStatusFeedback(null);
    setPendingStatus(null);
    try {
      await onUpdateOrderStatus(order, nextStatus);
      setStatusFeedback({
        type: 'ok',
        text: tr(
          locale,
          `وضعیت سفارش به «${st.orders.statuses[nextStatus]}» تغییر کرد و در رهگیری همگام شد.`,
          `Order status updated to "${st.orders.statuses[nextStatus]}" and synced with tracking.`,
          `تم تحديث حالة الطلب إلى «${st.orders.statuses[nextStatus]}» ومزامنتها مع التتبع.`
        ),
      });
    } catch (err) {
      setStatusFeedback({
        type: 'err',
        text: formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در به‌روزرسانی وضعیت سفارش. لطفاً دسترسی مدیر و اتصال را بررسی کنید.',
            'Failed to update order status. Please verify admin permissions and your connection.',
            'تعذر تحديث حالة الطلب. يرجى التحقق من صلاحيات المدير والاتصال.'
          )
        ),
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleStatusSelect = (nextStatus: OrderStatus) => {
    if (nextStatus === order.status) {
      setPendingStatus(null);
      return;
    }
    setStatusFeedback(null);
    if (CONFIRM_REQUIRED_ORDER_STATUSES.has(nextStatus)) {
      setPendingStatus(nextStatus);
      return;
    }
    void commitStatusChange(nextStatus);
  };

  const handleSaveNotes = async () => {
    if (!canSaveNotes) return;
    setSavingNotes(true);
    setNotesFeedback(null);
    try {
      await onUpdateOrderNotes(order, trimmedDraft);
      lastSavedNotesRef.current = trimmedDraft;
      setNotesFeedback({
        type: 'ok',
        text: tr(
          locale,
          'یادداشت داخلی مدیر با موفقیت ذخیره شد.',
          'Internal admin notes saved successfully.',
          'تم حفظ الملاحظة الداخلية للمدير بنجاح.'
        ),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'ADMIN_NOTES_TOO_LONG') {
        setNotesFeedback({
          type: 'err',
          text: tr(
            locale,
            `یادداشت مدیر نمی‌تواند بیشتر از ${formatNumber(ORDER_ADMIN_NOTES_MAX, locale)} کاراکتر باشد.`,
            `Admin notes cannot exceed ${ORDER_ADMIN_NOTES_MAX} characters.`,
            `لا يمكن أن تتجاوز ملاحظات المدير ${ORDER_ADMIN_NOTES_MAX} حرفاً.`
          ),
        });
      } else {
        setNotesFeedback({
          type: 'err',
          text: formatAdminFirestoreError(
            err,
            locale,
            tr(
              locale,
              'ذخیره یادداشت داخلی مدیر انجام نشد. لطفاً دوباره تلاش کنید.',
              'Failed to save internal admin notes. Please try again.',
              'تعذر حفظ الملاحظة الداخلية للمدير. يرجى المحاولة مرة أخرى.'
            )
          ),
        });
      }
    } finally {
      setSavingNotes(false);
    }
  };

  const notProvided = tr(locale, 'ثبت نشده', 'Not provided', 'غير متوفر');
  const fullName = `${order.customerFirstName} ${order.customerLastName}`.trim() || notProvided;
  const trackingCode = order.trackingCode || order.referenceNumber || order.id;
  const shippingNoteText = order.shippingNote ? getAdminReferenceText(order.shippingNote, locale, '') : '';

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-end">
      <div
        onClick={handleClose}
        className="absolute inset-0 bg-black/60"
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={tr(locale, 'جزئیات کامل سفارش', 'Order Details', 'تفاصيل الطلب الكاملة')}
        className="relative z-10 flex h-full w-full max-w-2xl flex-col overflow-y-auto border-s border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] focus:outline-none"
      >
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-[#D6D1C6] bg-[#FAF9F6] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-[19px] font-semibold text-[#141413]">
              {tr(locale, 'جزئیات کامل سفارش', 'Order Details', 'تفاصيل الطلب')}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#58554F]">
              <span>
                {tr(locale, 'کد پیگیری:', 'Tracking:', 'رمز التتبع:')}{' '}
                <strong dir="ltr" className="font-mono font-semibold text-[#141413]">
                  {trackingCode}
                </strong>
              </span>
              <span className="break-all">
                {tr(locale, 'شناسه سفارش:', 'Order ID:', 'معرّف الطلب:')}{' '}
                <span dir="ltr" className="font-mono text-[11px] text-[#6B655B]">
                  {order.id}
                </span>
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={savingNotes || updatingStatus}
            onClick={handleClose}
            aria-label={tr(locale, 'بستن', 'Close', 'إغلاق')}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] text-[#141413] hover:border-[#141413] disabled:opacity-50"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 space-y-6 p-5 sm:p-6">
          {/* Status & Payment Control */}
          <section className="space-y-4 border border-[#D6D1C6] bg-[#FFFFFF] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-block border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${PAYMENT_STATUS_BADGE[pStatus]}`}
                >
                  {st.orders.paymentStatuses[pStatus]}
                </span>
                <span className="border border-[#D6D1C6] bg-[#F6F5F1] px-2.5 py-1 text-[11px] font-medium text-[#3F3B34]">
                  {st.orders.paymentMethods[pMethod]}
                </span>
                <span className="border border-[#D6D1C6] bg-[#F6F5F1] px-2.5 py-1 text-[11px] font-medium text-[#3F3B34]">
                  {getOrderLocaleLabel(order.locale, locale)}
                </span>
              </div>
              {order.transactionRef && (
                <span dir="ltr" className="font-mono text-[11px] text-[#29432F]">
                  Ref: {order.transactionRef}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor="od-status" className="text-[13px] font-medium text-[#141413]">
                {st.adminTabs.updateStatusLabel}
              </label>
              <div className="flex items-center gap-2">
                {isStatusBusy && <Loader2 className="h-4 w-4 animate-spin text-[#9C815D]" aria-hidden="true" />}
                <select
                  id="od-status"
                  disabled={isStatusBusy}
                  value={pendingStatus ?? order.status}
                  onChange={(e) => handleStatusSelect(e.target.value as OrderStatus)}
                  className="min-h-[42px] w-full border border-[#D6D1C6] bg-[#FAF9F6] px-3 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none disabled:opacity-50 sm:w-56"
                >
                  {ALL_ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {st.orders.statuses[status]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pendingStatus && (
              <div
                role="alertdialog"
                aria-label={tr(locale, 'تأیید تغییر وضعیت سفارش', 'Confirm status change', 'تأكيد تغيير حالة الطلب')}
                className="space-y-3 border border-[#D4A76A] bg-[#FDF6EA] px-4 py-3 text-[13px] text-[#5C3D12]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9C651D]" aria-hidden="true" />
                  <p className="leading-[1.7]">
                    {tr(
                      locale,
                      `آیا از تغییر وضعیت سفارش به «${st.orders.statuses[pendingStatus]}» مطمئن هستید؟ این تغییر در صفحه پیگیری مشتری نیز اعمال می‌شود.`,
                      `Confirm changing order status to "${st.orders.statuses[pendingStatus]}"? This also updates public order tracking.`,
                      `هل أنت متأكد من تغيير حالة الطلب إلى «${st.orders.statuses[pendingStatus]}»؟ سيظهر التغيير أيضاً في صفحة التتبع.`
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isStatusBusy}
                    onClick={() => setPendingStatus(null)}
                    className="min-h-[38px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-4 text-[12px] font-medium text-[#141413] hover:border-[#141413] disabled:opacity-50"
                  >
                    {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                  </button>
                  <button
                    type="button"
                    disabled={isStatusBusy}
                    onClick={() => void commitStatusChange(pendingStatus)}
                    className="min-h-[38px] cursor-pointer border border-[#7A3530] bg-[#7A3530] px-4 text-[12px] font-medium text-[#FAF9F6] hover:bg-[#612723] disabled:opacity-50"
                  >
                    {tr(locale, 'تأیید تغییر وضعیت', 'Confirm change', 'تأكيد التغيير')}
                  </button>
                </div>
              </div>
            )}

            {statusFeedback && (
              <div
                role={statusFeedback.type === 'err' ? 'alert' : 'status'}
                className={`flex items-start gap-2 border px-3.5 py-2.5 text-[12px] ${
                  statusFeedback.type === 'ok'
                    ? 'border-[#B9CBBF] bg-[#F2F7F3] text-[#29432F]'
                    : 'border-[#D8B9B6] bg-[#FAF4F3] text-[#7A3530]'
                }`}
              >
                {statusFeedback.type === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{statusFeedback.text}</span>
              </div>
            )}
          </section>

          {/* Customer Information & Shipping Address */}
          <section className="space-y-4 border border-[#D6D1C6] bg-[#FFFFFF] p-4 sm:p-5">
            <h3 className="flex items-center gap-2 border-b border-[#E5E1D8] pb-2.5 text-[14px] font-semibold text-[#141413]">
              <User className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
              <span>{tr(locale, 'اطلاعات مشتری و ارسال', 'Customer & Delivery Information', 'بيانات العميل والشحن')}</span>
            </h3>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-medium text-[#6B655B]">
                  {tr(locale, 'نام و نام خانوادگی', 'Full Name', 'الاسم الكامل')}
                </dt>
                <dd className="mt-0.5 font-medium text-[#141413]">{fullName}</dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-[#6B655B]">
                  {tr(locale, 'تاریخ ثبت سفارش', 'Order Date', 'تاريخ الطلب')}
                </dt>
                <dd className="mt-0.5 tabular-nums text-[#141413]">
                  {formatDateTime(order.createdAt, locale)}
                </dd>
              </div>

              <div>
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <Phone className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'شماره تماس', 'Phone Number', 'رقم الهاتف')}</span>
                </dt>
                <dd dir="ltr" className="mt-0.5 text-start font-mono text-[13px] text-[#141413]">
                  {order.phoneNumber || notProvided}
                </dd>
              </div>

              <div>
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <Mail className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'ایمیل', 'Email', 'البريد الإلكتروني')}</span>
                </dt>
                <dd dir="ltr" className="mt-0.5 break-all text-start text-[13px] text-[#141413]">
                  {order.email || notProvided}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-[#6B655B]">
                  {tr(locale, 'کشور / شهر', 'Country / City', 'الدولة / المدينة')}
                </dt>
                <dd className="mt-0.5 text-[#141413]">
                  {[order.country, order.city].filter(Boolean).join(' / ') || notProvided}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-medium text-[#6B655B]">
                  {tr(locale, 'کد پستی', 'Postal Code', 'الرمز البريدي')}
                </dt>
                <dd dir="ltr" className="mt-0.5 text-start font-mono text-[#141413]">
                  {order.postalCode || notProvided}
                </dd>
              </div>

              <div className="sm:col-span-2">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-[#6B655B]">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>{tr(locale, 'آدرس کامل تحویل', 'Full Delivery Address', 'العنوان الكامل للتوصيل')}</span>
                </dt>
                <dd className="mt-1 whitespace-pre-line border border-[#ECE9E2] bg-[#FAF9F6] px-3 py-2 text-[13px] leading-[1.7] text-[#141413]">
                  {order.deliveryAddress || notProvided}
                </dd>
              </div>
            </dl>
          </section>

          {/* Order Items & Locked Totals */}
          <section className="space-y-4 border border-[#D6D1C6] bg-[#FFFFFF] p-4 sm:p-5">
            <h3 className="flex items-center justify-between gap-2 border-b border-[#E5E1D8] pb-2.5 text-[14px] font-semibold text-[#141413]">
              <span className="flex items-center gap-2">
                <Package className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
                <span>{tr(locale, 'اقلام سفارش', 'Order Items', 'عناصر الطلب')}</span>
              </span>
              <span className="tabular-nums text-[12px] font-normal text-[#58554F]">
                {formatNumber(order.items.length, locale)}{' '}
                {tr(locale, 'قلم', 'item(s)', 'منتج')}
              </span>
            </h3>

            {order.items.length === 0 ? (
              <p className="text-[13px] text-[#6B655B]">
                {tr(locale, 'آیتمی در این سفارش ثبت نشده است.', 'No items recorded for this order.', 'لا توجد منتجات مسجلة في هذا الطلب.')}
              </p>
            ) : (
              <ul className="divide-y divide-[#ECE9E2]">
                {order.items.map((item) => {
                  const { unitPrice, lineTotal } = resolveLockedItemPrices(item, currency);
                  const productTitle = getAdminReferenceText(item.productName, locale, item.sku || item.productId);
                  return (
                    <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="h-16 w-14 shrink-0 overflow-hidden border border-[#E5E1D8] bg-[#ECE9E2]">
                        {item.imageUrl && isSafeHttpUrl(item.imageUrl) ? (
                          <img
                            src={item.imageUrl}
                            alt={productTitle}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#8A8377]">
                            <Package className="h-5 w-5" strokeWidth={1.4} aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[13px] font-semibold text-[#141413]">{productTitle}</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#6B655B]">
                          {item.sku && (
                            <span dir="ltr" className="font-mono">
                              SKU: {item.sku}
                            </span>
                          )}
                          {item.dimensionsLabel && <span>{item.dimensionsLabel}</span>}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
                          <span className="tabular-nums text-[#58554F]">
                            {formatNumber(item.quantity, locale)} ×{' '}
                            {formatCurrencyAmount(unitPrice, currency, locale)}
                          </span>
                          <span className="tabular-nums font-semibold text-[#141413]">
                            {formatCurrencyAmount(lineTotal, currency, locale)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="space-y-2 border-t border-[#D6D1C6] pt-3 text-[13px]">
              <div className="flex items-center justify-between gap-2 text-[#58554F]">
                <span>{tr(locale, 'جمع جزء اقلام', 'Subtotal', 'المجموع الفرعي')}</span>
                <span className="tabular-nums">{formatCurrencyAmount(subtotal, currency, locale)}</span>
              </div>
              {order.shippingCost > 0 && (
                <div className="flex items-center justify-between gap-2 text-[#58554F]">
                  <span>{tr(locale, 'هزینه ارسال', 'Shipping', 'تكلفة الشحن')}</span>
                  <span className="tabular-nums">
                    {formatCurrencyAmount(order.shippingCost, currency, locale)}
                  </span>
                </div>
              )}
              {order.discountAmount > 0 && (
                <div className="flex items-center justify-between gap-2 text-[#29432F]">
                  <span>{tr(locale, 'تخفیف', 'Discount', 'الخصم')}</span>
                  <span className="tabular-nums">
                    −{formatCurrencyAmount(order.discountAmount, currency, locale)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-[#ECE9E2] pt-2 text-[15px] font-semibold text-[#141413]">
                <span>{st.orders.totalLabel}</span>
                <span className="tabular-nums">{formatCurrencyAmount(finalAmount, currency, locale)}</span>
              </div>
              {shippingNoteText && (
                <p className="pt-1 text-[11px] leading-[1.6] text-[#6B655B]">{shippingNoteText}</p>
              )}
            </div>
          </section>

          {/* Customer Notes (Read-only, strictly separated from admin notes) */}
          <section className="space-y-2 border border-[#D6D1C6] bg-[#FFFFFF] p-4 sm:p-5">
            <h3 className="text-[13px] font-semibold text-[#141413]">
              {tr(locale, 'یادداشت مشتری', 'Customer Note', 'ملاحظة العميل')}
            </h3>
            <p className="whitespace-pre-line text-[13px] leading-[1.8] text-[#4F4B44]">
              {order.additionalNotes?.trim()
                ? order.additionalNotes
                : tr(
                    locale,
                    'مشتری یادداشتی ثبت نکرده است.',
                    'No customer note was provided.',
                    'لم يُضف العميل أي ملاحظة.'
                  )}
            </p>
          </section>

          {/* Internal Admin Notes (Private — never exposed to customers or public tracking) */}
          <section className="space-y-3 border border-[#C9B89C] bg-[#FBF7EF] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="od-admin-notes"
                className="flex items-center gap-2 text-[14px] font-semibold text-[#141413]"
              >
                <Lock className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {tr(locale, 'یادداشت داخلی مدیر', 'Internal Admin Notes', 'ملاحظات المدير الداخلية')}
                </span>
              </label>
              <span className="border border-[#9C815D]/50 bg-[#FFFFFF] px-2 py-0.5 text-[10px] font-medium text-[#6B5335]">
                {tr(locale, 'فقط مدیر', 'Admin only', 'للمدير فقط')}
              </span>
            </div>

            <p className="text-[11px] leading-[1.7] text-[#6B5335]">
              {tr(
                locale,
                'این یادداشت فقط در پنل مدیریت ذخیره و نمایش داده می‌شود و هرگز در نمای عمومی یا صفحه پیگیری مشتری نمایش داده نمی‌شود.',
                'Saved strictly inside the private order record. Never shown to customers or on public tracking.',
                'تُحفظ هذه الملاحظة بشكل خاص داخل لوحة الإدارة فقط ولا تظهر أبداً للعميل أو في صفحة التتبع.'
              )}
            </p>

            <textarea
              id="od-admin-notes"
              rows={4}
              maxLength={ORDER_ADMIN_NOTES_MAX}
              disabled={savingNotes}
              value={draftNotes}
              onChange={(e) => {
                setDraftNotes(e.target.value);
                if (notesFeedback) setNotesFeedback(null);
              }}
              placeholder={tr(
                locale,
                'مثلاً: هماهنگی ارسال با باربری، تماس پیگیری یا توضیحات داخلی...',
                'e.g. Courier scheduling, follow-up call summary, or internal remarks...',
                'مثال: تفاصيل التنسيق مع شركة الشحن أو ملخص المتابعة الداخلية...'
              )}
              className="w-full resize-y border border-[#D6D1C6] bg-[#FFFFFF] px-3.5 py-2.5 text-[13px] leading-[1.7] text-[#141413] placeholder:text-[#8A8377] focus:border-[#9C815D] focus:outline-none disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span
                className={`tabular-nums text-[11px] ${
                  notesTooLong ? 'font-medium text-[#7A3530]' : 'text-[#6B655B]'
                }`}
              >
                {formatNumber(trimmedDraft.length, locale)} /{' '}
                {formatNumber(ORDER_ADMIN_NOTES_MAX, locale)}
              </span>

              <button
                type="button"
                disabled={!canSaveNotes}
                onClick={() => void handleSaveNotes()}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-5 text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-50"
              >
                {savingNotes ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>
                  {tr(locale, 'ذخیره یادداشت مدیر', 'Save Admin Notes', 'حفظ ملاحظات المدير')}
                </span>
              </button>
            </div>

            {notesFeedback && (
              <div
                role={notesFeedback.type === 'err' ? 'alert' : 'status'}
                className={`flex items-start gap-2 border px-3.5 py-2.5 text-[12px] ${
                  notesFeedback.type === 'ok'
                    ? 'border-[#B9CBBF] bg-[#F2F7F3] text-[#29432F]'
                    : 'border-[#D8B9B6] bg-[#FAF4F3] text-[#7A3530]'
                }`}
              >
                {notesFeedback.type === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{notesFeedback.text}</span>
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
