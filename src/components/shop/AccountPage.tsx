import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatDateTime, formatDemoPrice } from '../../utils/format';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function AccountPage() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];
  const { user, signInWithGoogle, signOut, authError } = useAuth();
  const { profile, saveProfile, orders, wishlistProducts } = useStore();

  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber);
  const [email, setEmail] = useState(profile.email);
  const [country, setCountry] = useState(profile.country);
  const [city, setCity] = useState(profile.city);
  const [address, setAddress] = useState(profile.address);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setPhoneNumber(profile.phoneNumber);
    setEmail(profile.email || user?.email || '');
    setCountry(profile.country);
    setCity(profile.city);
    setAddress(profile.address);
  }, [profile, user]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError(null);
    if (!user) {
      setSaveError('برای ذخیره دائمی اطلاعات، ابتدا با حساب Google وارد شوید.');
      return;
    }
    setSaving(true);
    try {
      await saveProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        country: country.trim(),
        city: city.trim(),
        address: address.trim(),
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2400);
    } catch {
      setSaveError('ذخیره اطلاعات انجام نشد. اتصال اینترنت و دسترسی Firebase را بررسی کنید.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full border border-[#D6D1C6] bg-[#FFFFFF] px-4 py-2.5 text-[14px] text-[#141413] focus:border-[#9C815D] focus:outline-none';

  return (
    <section
      id="account-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-20"
    >
      <Container>
        <SectionHeading
          kicker={st.account.kicker}
          title={st.account.title}
          description={st.account.description}
          tone="light"
        />

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Authentication & Quick Links */}
          <div className="space-y-6 lg:col-span-4">
            <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-6">
              <div className="flex items-center gap-2 text-[#7B6343]">
                <ShieldCheck className="h-5 w-5" strokeWidth={1.6} />
                <h2 className="text-[14px] font-medium text-[#141413]">
                  {st.account.authSectionTitle}
                </h2>
              </div>

              {user ? (
                <div className="mt-4 space-y-4">
                  <p className="text-[13px] text-[#58554F]">
                    {st.account.signedInLabel}:
                    <br />
                    <strong dir="ltr" className="text-[#141413]">
                      {user.email}
                    </strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 border border-[#141413] px-4 text-[13px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6]"
                  >
                    <LogOut className="h-4 w-4" strokeWidth={1.6} />
                    <span>{st.account.signOutLabel}</span>
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <p className="text-[13px] leading-[1.75] text-[#58554F]">
                    {st.account.signedOutNote}
                  </p>
                  {authError && (
                    <p role="alert" className="text-[12px] text-[#7A3530]">
                      {authError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="min-h-[44px] w-full cursor-pointer border border-[#141413] bg-[#141413] px-4 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343]"
                  >
                    {st.account.signInWithGoogleLabel}
                  </button>
                </div>
              )}
            </div>

            <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-6">
              <h2 className="text-[14px] font-medium text-[#141413]">
                {st.account.quickLinksHeading}
              </h2>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'orders' })}
                  className="min-h-[40px] cursor-pointer border border-[#D6D1C6] px-4 text-start text-[13px] hover:border-[#141413]"
                >
                  {st.nav.ordersLabel} ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'wishlist' })}
                  className="min-h-[40px] cursor-pointer border border-[#D6D1C6] px-4 text-start text-[13px] hover:border-[#141413]"
                >
                  {st.nav.wishlistLabel} ({wishlistProducts.length})
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'track' })}
                  className="min-h-[40px] cursor-pointer border border-[#D6D1C6] px-4 text-start text-[13px] hover:border-[#141413]"
                >
                  {st.nav.trackOrder}
                </button>
              </div>
            </div>
          </div>

          {/* Profile Form + Recent Orders */}
          <div className="space-y-8 lg:col-span-8">
            <form
              onSubmit={handleSave}
              className="border border-[#D6D1C6] bg-[#FAF9F6] p-6 sm:p-8"
            >
              <h2 className="font-display text-[22px] text-[#141413]">
                {st.account.profileHeading}
              </h2>
              <p className="mt-1.5 text-[12px] text-[#6B655B]">{user ? 'اطلاعات این بخش در حساب کاربری Firebase ذخیره می‌شود.' : 'برای ذخیره دائمی اطلاعات، ابتدا وارد حساب Google شوید.'}</p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="acc-first" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.firstName}
                  </label>
                  <input
                    id="acc-first"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="acc-last" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.lastName}
                  </label>
                  <input
                    id="acc-last"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="acc-phone" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.phoneNumber}
                  </label>
                  <input
                    id="acc-phone"
                    type="tel"
                    dir="ltr"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className={`${inputClass} text-start`}
                  />
                </div>
                <div>
                  <label htmlFor="acc-email" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.email}
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputClass} text-start`}
                  />
                </div>
                <div>
                  <label htmlFor="acc-country" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.country}
                  </label>
                  <input
                    id="acc-country"
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="acc-city" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.city}
                  </label>
                  <input
                    id="acc-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="acc-address" className="text-[12px] font-medium text-[#4F4B44]">
                    {st.checkout.fields.deliveryAddress}
                  </label>
                  <textarea
                    id="acc-address"
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                {saveError && <p role="alert" className="w-full text-[12px] text-[#7A3530]">{saveError}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] cursor-pointer border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
                >
                  {saving ? 'در حال ذخیره...' : st.account.saveProfileLabel}
                </button>
                {saved && (
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 text-[13px] text-[#2E5438]"
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
                    {st.account.profileSavedLabel}
                  </span>
                )}
              </div>
            </form>

            {orders.length > 0 && (
              <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-6">
                <h2 className="font-display text-[20px] text-[#141413]">
                  {st.account.recentOrdersHeading}
                </h2>
                <ul className="mt-4 divide-y divide-[#E5E1D8] text-[13px]">
                  {orders.slice(0, 3).map((order) => (
                    <li
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <span dir="ltr" className="font-mono font-medium">
                          {order.referenceNumber}
                        </span>
                        <p className="text-[11px] text-[#6B655B]">
                          {formatDateTime(order.createdAt, locale)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums font-medium">
                          {formatDemoPrice(order.totalUsd, locale)}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateTo({ page: 'track', ref: order.referenceNumber })}
                          className="cursor-pointer border border-[#D6D1C6] px-3 py-1 text-[11px] hover:border-[#141413]"
                        >
                          {st.orders.trackActionLabel}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
