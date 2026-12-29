import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ImageOff,
  Info,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { ordersService, type ZarinpalStatus } from '../../services/ordersService';
import type { Order } from '../../types/commerce';
import {
  formatCurrencyAmount,
  formatNumber,
  getLocalizedText,
} from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function CheckoutPage() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    activeCurrency,
    activePaymentMethod,
    isCartStockValid,
    isCartPriceValid,
    storeContact,
    profile,
    submitOrder,
  } = useStore();

  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);
  const [email, setEmail] = useState(profile.email);
  const [country, setCountry] = useState(profile.country);
  const [city, setCity] = useState(profile.city);
  const [postalCode, setPostalCode] = useState(profile.postalCode ?? '');
  const [deliveryAddress, setDeliveryAddress] = useState(profile.address);
  const [additionalNotes, setAdditionalNotes] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [zarinpalStatus, setZarinpalStatus] = useState<ZarinpalStatus>({
    configured: false,
    sandbox: false,
  });
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const isZarinpalMode = activePaymentMethod === 'zarinpal';

  useEffect(() => {
    if (!isZarinpalMode) return;
    let active = true;
    void ordersService.getZarinpalStatus().then((status) => {
      if (active) setZarinpalStatus(status);
    });
    return () => {
      active = false;
    };
  }, [isZarinpalMode]);

  const hasRealContact = Boolean(
    storeContact.phone ||
      storeContact.whatsapp ||
      storeContact.telegram ||
      storeContact.email ||
      storeContact.instagram
  );

  const inputClass =
    'mt-1.5 w-full border border-[#D6D1C6] bg-[#FFFFFF] px-4 py-3 text-[14px] text-[#141413] placeholder:text-[#8A8377] focus:border-[#9C815D] focus:outline-none disabled:opacity-60';
  const labelClass = 'flex items-center justify-between text-[13px] font-medium text-[#141413]';

  const handleStartZarinpalPayment = async (orderId: string) => {
    if (paying) return;
    setPaymentError(null);
    setPaying(true);
    try {
      const { paymentUrl } = await ordersService.requestZarinpalPayment(orderId);
      window.location.href = paymentUrl;
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'ZARINPAL_NOT_CONFIGURED') {
        setPaymentError(
          'درگاه پرداخت زرین‌پال هنوز روی سرور پیکربندی نشده است. وضعیت سفارش شما «پرداخت نشده» باقی می‌ماند.'
        );
      } else if (code === 'SERVER_DB_NOT_CONFIGURED') {
        setPaymentError(
          'دسترسی سمت سرور به پایگاه داده سفارش‌ها پیکربندی نشده است. لطفاً با مدیر فروشگاه تماس بگیرید.'
        );
      } else if (code === 'AMOUNT_TOO_LOW') {
        setPaymentError('مبلغ سفارش برای اتصال به درگاه زرین‌پال کمتر از حداقل مجاز (۱,۰۰۰ تومان) است.');
      } else {
        setPaymentError(
          'اتصال به درگاه زرین‌پال انجام نشد. سفارش شما با وضعیت «پرداخت نشده» ذخیره شده است؛ لطفاً دوباره تلاش کنید.'
        );
      }
      setPaying(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || submittingRef.current) return;
    setError(null);

    if (cartItems.length === 0) {
      setError(st.checkout.emptyCartNote);
      return;
    }

    if (!isCartStockValid) {
      setError(st.checkout.stockError);
      return;
    }

    if (!isCartPriceValid) {
      setError(
        locale === 'fa'
          ? 'قیمت تومانی برخی از محصولات سبد خرید ثبت نشده است. لطفاً سبد خرید را بررسی کنید.'
          : locale === 'ar'
            ? 'بعض المنتجات في السلة لا تحتوي على سعر بالدولار الأمريكي.'
            : 'Some items in your cart do not have a USD price configured.'
      );
      return;
    }

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !phoneNumber.trim() ||
      !country.trim() ||
      !city.trim() ||
      !deliveryAddress.trim()
    ) {
      setError(st.checkout.validationRequired);
      return;
    }

    const phoneDigits = phoneNumber.replace(/[^\d]/g, '');
    if (phoneDigits.length < 5) {
      setError(st.checkout.validationPhone);
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(st.checkout.validationEmail);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const order = await submitOrder({
        customerFirstName: firstName,
        customerLastName: lastName,
        phoneNumber,
        email,
        country,
        city,
        postalCode,
        deliveryAddress,
        additionalNotes,
        locale,
      });
      setConfirmedOrder(order);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'CURRENCY_PRICE_UNSET') {
        setError(
          locale === 'fa'
            ? 'قیمت تومانی یکی از فرش‌ها ثبت نشده است.'
            : locale === 'ar'
              ? 'لم يُحدد السعر بالدولار لإحدى السجادات في سلتك.'
              : 'USD price is unset for one of the carpets in your cart.'
        );
      } else if (code === 'INSUFFICIENT_STOCK' || code === 'PRODUCT_NOT_FOUND') {
        setError(st.checkout.stockError);
      } else {
        setError(
          locale === 'fa'
            ? 'ثبت سفارش در پایگاه داده انجام نشد. لطفاً دوباره تلاش کنید.'
            : locale === 'ar'
              ? 'تعذر حفظ الطلب في قاعدة البيانات. يُرجى المحاولة مرة أخرى.'
              : 'Could not save your order to the database. Please try again.'
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const orderCurrency = confirmedOrder.currency;
    const orderAmount = confirmedOrder.finalAmount;
    const orderIsOffline = confirmedOrder.paymentMethod === 'offline_contact';
    const workingHours = getLocalizedText(storeContact.workingHours, confirmedOrder.locale);

    const confirmationMessage =
      confirmedOrder.locale === 'en'
        ? 'Your order has been registered successfully. Please contact our store using the tracking code below to follow up on your order.'
        : confirmedOrder.locale === 'ar'
          ? 'تم تسجيل طلبك بنجاح. يُرجى التواصل مع متجرنا باستخدام رمز التتبع أدناه لمتابعة طلبك.'
          : zarinpalStatus.configured
            ? `سفارش شما با مبلغ تومانی در پایگاه داده ثبت شد.${
                zarinpalStatus.sandbox ? ' (محیط آزمایشی Sandbox زرین‌پال)' : ''
              } برای تکمیل خرید، روی دکمه پرداخت آنلاین زرین‌پال کلیک کنید. تا پیش از تأیید سمت سرور، وضعیت پرداخت «پرداخت نشده» باقی می‌ماند.`
            : 'سفارش شما با مبلغ تومانی در پایگاه داده ثبت شد. پرداخت آنلاین زرین‌پال پس از تنظیم کلید تجاری درگاه و تأیید سمت سرور فعال خواهد شد و تا آن زمان وضعیت پرداخت «پرداخت نشده» باقی می‌ماند.';

    return (
      <section className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-16 text-[#141413]">
        <Container className="max-w-2xl">
          <div
            role="status"
            aria-live="polite"
            className="border border-[#D6D1C6] bg-[#FAF9F6] p-8 sm:p-10"
          >
            <div className="flex items-start gap-4">
              <CheckCircle2
                className="mt-0.5 h-6 w-6 shrink-0 text-[#4D6B53]"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <div className="flex-1">
                <h1 className="font-display text-[28px] leading-[1.25] text-[#141413]">
                  {st.checkout.confirmedTitle}
                </h1>
                <p className="mt-3 text-[15px] leading-[1.85] text-[#4F4B44]">
                  {confirmationMessage}
                </p>

                <dl className="mt-6 space-y-3 border-y border-[#E5E1D8] py-5 text-[14px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.checkout.referenceLabel}</dt>
                    <dd
                      dir="ltr"
                      className="tabular-nums font-mono text-[16px] font-semibold text-[#141413]"
                    >
                      {confirmedOrder.trackingCode}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.checkout.statusLabel}</dt>
                    <dd className="border border-[#9C815D] bg-[#EFECE5] px-3 py-1 text-[12px] font-medium text-[#5E492D]">
                      {st.orders.statuses[confirmedOrder.status]}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.orders.paymentStatusLabel}</dt>
                    <dd className="border border-[#D6D1C6] bg-[#FFFFFF] px-3 py-1 text-[12px] font-medium text-[#141413]">
                      {st.orders.paymentStatuses[confirmedOrder.paymentStatus]}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.cart.finalTotalLabel}</dt>
                    <dd className="tabular-nums font-semibold text-[#141413]">
                      {formatCurrencyAmount(orderAmount, orderCurrency, locale)}
                    </dd>
                  </div>
                </dl>

                {/* Real Admin-Configured Contact Info for EN/AR offline orders (never fake) */}
                {orderIsOffline &&
                  (hasRealContact ? (
                    <div className="mt-5 border border-[#D4C7B2] bg-[#EFECE5] p-5 text-[13px] text-[#3F392F]">
                      <h2 className="font-semibold text-[#141413]">
                        {confirmedOrder.locale === 'ar'
                          ? 'بيانات التواصل مع المتجر'
                          : 'Store Contact Information'}
                      </h2>
                      <ul className="mt-3 space-y-2">
                        {storeContact.phone && (
                          <li className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} />
                            <a dir="ltr" href={`tel:${storeContact.phone}`} className="hover:underline">
                              {storeContact.phone}
                            </a>
                          </li>
                        )}
                        {storeContact.whatsapp && (
                          <li className="flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} />
                            <span dir="ltr">WhatsApp: {storeContact.whatsapp}</span>
                          </li>
                        )}
                        {storeContact.telegram && (
                          <li className="flex items-center gap-2">
                            <MessageCircle className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} />
                            <span dir="ltr">Telegram: {storeContact.telegram}</span>
                          </li>
                        )}
                        {storeContact.email && (
                          <li className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-[#7B6343]" strokeWidth={1.6} />
                            <a dir="ltr" href={`mailto:${storeContact.email}`} className="hover:underline">
                              {storeContact.email}
                            </a>
                          </li>
                        )}
                        {storeContact.instagram && (
                          <li dir="ltr" className="text-start">
                            Instagram: {storeContact.instagram}
                          </li>
                        )}
                        {workingHours && (
                          <li className="pt-1 text-[12px] text-[#58554F]">{workingHours}</li>
                        )}
                      </ul>
                    </div>
                  ) : (
                    <div className="mt-5 border border-[#D4C7B2] bg-[#EFECE5] p-5 text-[13px] leading-[1.75] text-[#3F392F]">
                      {confirmedOrder.locale === 'ar'
                        ? 'لم تُضف بيانات التواصل الرسمية للمتجر بعد. يُرجى الاحتفاظ برمز التتبع أعلاه والتحقق من حالة طلبك عبر صفحة تتبع الطلب، وسيتواصل معك فريقنا قريباً.'
                        : 'Our official store contact channels have not been published yet. Please keep your tracking code above and check the Track Order page while our team reviews your request.'}
                    </div>
                  ))}

                {/* Zarinpal redirect action ONLY for Persian orders when backend gateway is configured */}
                {!orderIsOffline &&
                  confirmedOrder.paymentStatus === 'unpaid' &&
                  zarinpalStatus.configured && (
                    <div className="mt-6 space-y-3">
                      <button
                        type="button"
                        disabled={paying}
                        onClick={() => void handleStartZarinpalPayment(confirmedOrder.id)}
                        className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 border border-[#7B6343] bg-[#7B6343] px-6 text-[14px] font-medium text-[#FAF9F6] transition-colors hover:bg-[#5E492D] disabled:opacity-60"
                      >
                        {paying ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CreditCard className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        )}
                        <span>
                          {paying
                            ? 'در حال انتقال به درگاه زرین‌پال...'
                            : zarinpalStatus.sandbox
                              ? 'پرداخت آزمایشی با زرین‌پال (Sandbox)'
                              : 'پرداخت آنلاین با زرین‌پال'}
                        </span>
                      </button>
                      {paymentError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[12px] text-[#7A3530]"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{paymentError}</span>
                        </div>
                      )}
                    </div>
                  )}

                <p className="mt-4 text-[12px] leading-[1.7] text-[#6B655B]">
                  {st.checkout.demoModeNote}
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo({ page: 'track', ref: confirmedOrder.trackingCode })
                    }
                    className="min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343]"
                  >
                    {st.checkout.trackOrderLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'orders' })}
                    className="min-h-[44px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-6 text-[13px] font-medium text-[#141413] hover:border-[#141413]"
                  >
                    {st.checkout.viewOrdersLabel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <section
      id="checkout-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <SectionHeading
          kicker={st.checkout.kicker}
          title={st.checkout.title}
          description={st.checkout.description}
          tone="light"
        />

        {/* Locale-specific payment notice (STRICT: Zarinpal for fa only, NO online payment for en/ar) */}
        <div className="mt-8 flex items-start gap-3 border border-[#D4C7B2] bg-[#EFECE5] px-5 py-4 text-[13px] text-[#3F392F]">
          {isZarinpalMode ? (
            <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
          )}
          <div>
            <p className="font-semibold text-[#141413]">
              {isZarinpalMode
                ? 'پرداخت ریالی از طریق درگاه بانکی زرین‌پال (تومان)'
                : st.checkout.noPaymentNoticeTitle}
            </p>
            <p className="mt-1 leading-[1.75]">
              {isZarinpalMode
                ? zarinpalStatus.configured
                  ? `سفارش‌های نسخه فارسی بر مبنای قیمت تومانی در پایگاه داده ثبت و به درگاه رسمی زرین‌پال${
                      zarinpalStatus.sandbox ? ' (حالت آزمایشی Sandbox)' : ''
                    } متصل می‌شوند. تأیید پرداخت فقط در سمت سرور انجام می‌گیرد.`
                  : 'سفارش‌های نسخه فارسی بر مبنای قیمت تومانی در پایگاه داده ثبت می‌شوند. تا پیش از اتصال کلید تجاری زرین‌پال روی سرور، سفارش با وضعیت پرداخت «پرداخت نشده» ذخیره می‌گردد.'
                : locale === 'ar'
                  ? 'يتم احتساب الأسعار بالدولار الأمريكي (USD). بعد إرسال الطلب ستحصل على رمز تتبع للتواصل مباشرة مع متجرنا ومتابعة الطلب دون دفع إلكتروني.'
                  : 'Prices are calculated in USD. After submitting your order, you will receive a tracking code to contact our store directly and follow up on your order without online payment.'}
            </p>
          </div>
        </div>

        {cartItems.length === 0 ? (
          <div className="mt-8 border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-14 text-center">
            <p className="text-[14px] text-[#58554F]">{st.checkout.emptyCartNote}</p>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'shop' })}
              className="mt-6 min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6]"
            >
              {st.cart.continueShoppingLabel}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Customer Delivery Info */}
            <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-6 sm:p-8 lg:col-span-7">
              <h2 className="font-display text-[24px] text-[#141413]">
                {st.checkout.customerHeading}
              </h2>

              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="co-first" className={labelClass}>
                    <span>
                      {st.checkout.fields.firstName} <span className="text-[#9C815D]">*</span>
                    </span>
                  </label>
                  <input
                    id="co-first"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="co-last" className={labelClass}>
                    <span>
                      {st.checkout.fields.lastName} <span className="text-[#9C815D]">*</span>
                    </span>
                  </label>
                  <input
                    id="co-last"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="co-phone" className={labelClass}>
                    <span>
                      {st.checkout.fields.phoneNumber} <span className="text-[#9C815D]">*</span>
                    </span>
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    dir="ltr"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    disabled={submitting}
                    className={`${inputClass} tabular-nums text-start`}
                  />
                </div>
                <div>
                  <label htmlFor="co-email" className={labelClass}>
                    <span>{st.checkout.fields.email}</span>
                    <span className="text-[11px] font-normal text-[#7A7368]">
                      {st.checkout.fields.optional}
                    </span>
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting}
                    className={`${inputClass} text-start`}
                  />
                </div>
                <div>
                  <label htmlFor="co-country" className={labelClass}>
                    <span>
                      {st.checkout.fields.country} <span className="text-[#9C815D]">*</span>
                    </span>
                  </label>
                  <input
                    id="co-country"
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="co-city" className={labelClass}>
                    <span>
                      {st.checkout.fields.city} <span className="text-[#9C815D]">*</span>
                    </span>
                  </label>
                  <input
                    id="co-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="co-postal" className={labelClass}>
                    <span>
                      {locale === 'fa' ? 'کد پستی' : locale === 'ar' ? 'الرمز البريدي' : 'Postal Code'}
                    </span>
                    <span className="text-[11px] font-normal text-[#7A7368]">
                      {st.checkout.fields.optional}
                    </span>
                  </label>
                  <input
                    id="co-postal"
                    type="text"
                    dir="ltr"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    disabled={submitting}
                    className={`${inputClass} tabular-nums text-start`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="co-address" className={labelClass}>
                    <span>
                      {st.checkout.fields.deliveryAddress} <span className="text-[#9C815D]">*</span>
                    </span>
                  </label>
                  <textarea
                    id="co-address"
                    rows={3}
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    disabled={submitting}
                    className={`${inputClass} resize-y`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="co-notes" className={labelClass}>
                    <span>{st.checkout.fields.additionalNotes}</span>
                    <span className="text-[11px] font-normal text-[#7A7368]">
                      {st.checkout.fields.optional}
                    </span>
                  </label>
                  <textarea
                    id="co-notes"
                    rows={3}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    disabled={submitting}
                    className={`${inputClass} resize-y`}
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-6 flex items-center gap-2 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Order Summary */}
            <aside className="border border-[#D6D1C6] bg-[#FAF9F6] p-6 sm:p-8 lg:col-span-5 lg:self-start">
              <h2 className="font-display text-[24px] text-[#141413]">
                {st.checkout.summaryHeading}
              </h2>

              <ul className="mt-5 divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
                {cartItems.map(({ product, quantity, unitPrice, lineTotal, hasValidCurrencyPrice }) => {
                  const title = getLocalizedText(product.name, locale, product.sku);
                  return (
                    <li key={product.id} className="flex gap-3 py-4">
                      {product.mainImageUrl ? (
                        <img
                          src={product.mainImageUrl}
                          alt={title}
                          className="h-16 w-14 shrink-0 border border-[#D9D5CC] object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-14 shrink-0 items-center justify-center border border-[#D9D5CC] bg-[#ECE9E2] text-[#8A8377]">
                          <ImageOff className="h-4 w-4" strokeWidth={1.4} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-[#141413]">{title}</p>
                        <p className="tabular-nums mt-0.5 text-[12px] text-[#6B655B]">
                          {formatNumber(quantity, locale)} ×{' '}
                          {formatCurrencyAmount(unitPrice, activeCurrency, locale)}
                        </p>
                      </div>
                      <p className="tabular-nums shrink-0 text-[13px] font-medium text-[#141413]">
                        {hasValidCurrencyPrice
                          ? formatCurrencyAmount(lineTotal, activeCurrency, locale)
                          : '—'}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <dl className="mt-5 space-y-2.5 border-b border-[#E5E1D8] pb-5 text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.totalQuantityLabel}</dt>
                  <dd className="tabular-nums">{formatNumber(cartCount, locale)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.subtotalLabel}</dt>
                  <dd className="tabular-nums font-medium">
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

              <button
                type="submit"
                disabled={submitting || !isCartStockValid || !isCartPriceValid}
                className="mt-6 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] text-[14px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {submitting
                    ? st.checkout.submittingLabel
                    : isZarinpalMode
                      ? 'ثبت سفارش و آماده‌سازی پرداخت زرین‌پال'
                      : st.checkout.submitOrderLabel}
                </span>
              </button>

              <p className="mt-3 text-[11px] leading-[1.6] text-[#6B655B]">
                {st.checkout.demoModeNote}
              </p>
            </aside>
          </form>
        )}
      </Container>
    </section>
  );
}
