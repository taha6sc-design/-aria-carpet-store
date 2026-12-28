import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import type { Order } from '../../types/commerce';
import { formatDemoPrice, formatNumber } from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function CheckoutPage() {
  const { user, signInWithGoogle } = useAuth();
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { cartItems, cartCount, cartSubtotalUsd, isCartStockValid, profile, submitDemoOrder } =
    useStore();

  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);
  const [email, setEmail] = useState(profile.email);
  const [country, setCountry] = useState(profile.country);
  const [city, setCity] = useState(profile.city);
  const [deliveryAddress, setDeliveryAddress] = useState(profile.address);
  const [additionalNotes, setAdditionalNotes] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const inputClass =
    'mt-1.5 w-full border border-[#D6D1C6] bg-[#FFFFFF] px-4 py-3 text-[14px] text-[#141413] placeholder:text-[#8A8377] focus:border-[#9C815D] focus:outline-none disabled:opacity-60';
  const labelClass = 'flex items-center justify-between text-[13px] font-medium text-[#141413]';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (!user) {
      await signInWithGoogle();
      return;
    }

    if (cartItems.length === 0) {
      setError(st.checkout.emptyCartNote);
      return;
    }

    if (!isCartStockValid) {
      setError(st.checkout.stockError);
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

    setSubmitting(true);
    try {
      const order = await submitDemoOrder({
        customerFirstName: firstName,
        customerLastName: lastName,
        phoneNumber,
        email,
        country,
        city,
        deliveryAddress,
        additionalNotes,
        locale,
      });
      setConfirmedOrder(order);
    } catch {
      setError(st.checkout.stockError);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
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
                  {st.checkout.confirmedDescription}
                </p>

                <dl className="mt-6 space-y-3 border-y border-[#E5E1D8] py-5 text-[14px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.checkout.referenceLabel}</dt>
                    <dd
                      dir="ltr"
                      className="tabular-nums font-mono text-[16px] font-semibold text-[#141413]"
                    >
                      {confirmedOrder.referenceNumber}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.checkout.statusLabel}</dt>
                    <dd className="border border-[#9C815D] bg-[#EFECE5] px-3 py-1 text-[12px] font-medium text-[#5E492D]">
                      {st.orders.statuses[confirmedOrder.status]}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-[#6B655B]">{st.cart.finalTotalLabel}</dt>
                    <dd className="tabular-nums font-semibold text-[#141413]">
                      {formatDemoPrice(confirmedOrder.totalUsd, locale)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-[12px] leading-[1.7] text-[#6B655B]">
                  {st.checkout.demoModeNote}
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo({ page: 'track', ref: confirmedOrder.referenceNumber })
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

        {/* Explicit No Online Payment Notice */}
        <div className="mt-8 flex items-start gap-3 border border-[#D4C7B2] bg-[#EFECE5] px-5 py-4 text-[13px] text-[#3F392F]">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#141413]">{st.checkout.noPaymentNoticeTitle}</p>
            <p className="mt-1 leading-[1.75]">{st.checkout.noPaymentNoticeBody}</p>
            <p className="mt-2 leading-[1.75]">{user ? 'با ثبت سفارش، درخواست در حساب کاربری شما ذخیره می‌شود.' : 'برای ثبت و مشاهده دائمی سفارش، ابتدا با حساب Google وارد شوید.'}</p>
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
                {cartItems.map(({ product, quantity, lineTotalUsd }) => (
                  <li key={product.id} className="flex gap-3 py-4">
                    <img
                      src={product.mainImageUrl}
                      alt={product.name[locale]}
                      className="h-16 w-14 shrink-0 border border-[#D9D5CC] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[#141413]">
                        {product.name[locale]}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[12px] text-[#6B655B]">
                        {formatNumber(quantity, locale)} × {formatDemoPrice(product.priceUsd, locale)}
                      </p>
                    </div>
                    <p className="tabular-nums shrink-0 text-[13px] font-medium text-[#141413]">
                      {formatDemoPrice(lineTotalUsd, locale)}
                    </p>
                  </li>
                ))}
              </ul>

              <dl className="mt-5 space-y-2.5 border-b border-[#E5E1D8] pb-5 text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.totalQuantityLabel}</dt>
                  <dd className="tabular-nums">{formatNumber(cartCount, locale)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#58554F]">{st.cart.subtotalLabel}</dt>
                  <dd className="tabular-nums font-medium">
                    {formatDemoPrice(cartSubtotalUsd, locale)}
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
                  {formatDemoPrice(cartSubtotalUsd, locale)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || !isCartStockValid}
                className="mt-6 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] text-[14px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {submitting ? st.checkout.submittingLabel : !user ? 'ورود با Google و ثبت سفارش' : st.checkout.submitOrderLabel}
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
