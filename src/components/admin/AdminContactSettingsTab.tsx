import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, RefreshCw } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { formatAdminFirestoreError } from '../../lib/firebase';
import { EMPTY_STORE_CONTACT, storeSettingsService } from '../../services/storeSettingsService';
import type { StoreContactSettings } from '../../types/commerce';
import {
  evaluateStoreContactTranslation,
  formatIssueReason,
  tr,
} from '../../utils/localization';
import { TranslationStatusBadge } from './TranslationStatusBadge';

interface AdminContactSettingsTabProps {
  onSaved: () => Promise<void>;
}

type ContactLoadStatus = 'loading' | 'error' | 'empty' | 'ready';

export function AdminContactSettingsTab({ onSaved }: AdminContactSettingsTabProps) {
  const { locale } = useLocale();

  const [form, setForm] = useState<Omit<StoreContactSettings, 'updatedAt'>>(EMPTY_STORE_CONTACT);
  const [loadStatus, setLoadStatus] = useState<ContactLoadStatus>('loading');
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadContact = useCallback(async () => {
    setLoadStatus('loading');
    setLoadError(null);
    setMessage(null);
    try {
      const { contact, exists } = await storeSettingsService.getContactWithMeta();
      setForm({
        phone: contact.phone,
        whatsapp: contact.whatsapp,
        telegram: contact.telegram,
        email: contact.email,
        instagram: contact.instagram,
        workingHours: contact.workingHours,
      });
      setHasLoadedOnce(true);
      setLoadError(null);
      setLoadStatus(exists ? 'ready' : 'empty');
    } catch (err) {
      // Never overwrite form state with EMPTY_STORE_CONTACT on read failure
      setLoadError(
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در بارگذاری تنظیمات تماس از پایگاه داده. برای جلوگیری از بازنویسی اطلاعات قبلی، ذخیره موقتاً غیرفعال شد.',
            'Failed to load contact settings from the database. Saving is disabled to protect existing data.',
            'تعذر تحميل بيانات التواصل من قاعدة البيانات. تم تعطيل الحفظ مؤقتاً لحماية البيانات الحالية.'
          )
        )
      );
      setLoadStatus('error');
    }
  }, [locale]);

  useEffect(() => {
    void loadContact();
  }, [loadContact]);

  const translationReport = useMemo(
    () => evaluateStoreContactTranslation(form),
    [form]
  );

  const canSave = hasLoadedOnce && loadStatus !== 'loading' && loadStatus !== 'error' && !saving;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setMessage(null);
    try {
      await storeSettingsService.saveContact(form);
      await onSaved();
      setLoadStatus('ready');
      setMessage({
        type: 'ok',
        text: tr(
          locale,
          'اطلاعات تماس فروشگاه در Firestore ذخیره شد و بلافاصله در بخش تماس صفحه اصلی (فارسی، انگلیسی و عربی) و صفحه تأیید سفارش‌ها هماهنگ می‌شود.',
          'Store contact details saved to Firestore and synced across the homepage Contact section (FA, EN, AR) and order confirmation views.',
          'تم حفظ بيانات التواصل في Firestore ومزامنتها فوراً مع قسم التواصل في الصفحة الرئيسية (FA، EN، AR) وصفحات تأكيد الطلبات.'
        ),
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در ذخیره اطلاعات تماس فروشگاه.',
            'Failed to save store contact settings.',
            'تعذر حفظ بيانات التواصل للمتجر.'
          )
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'mt-1.5 min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3.5 py-2 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EFECE6] disabled:text-[#6B655B]';

  if (loadStatus === 'loading' && !hasLoadedOnce) {
    return (
      <div className="flex items-center gap-3 py-12 text-[14px] text-[#58554F]">
        <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" />
        <span>
          {tr(
            locale,
            'در حال بارگذاری تنظیمات تماس...',
            'Loading contact settings...',
            'جارٍ تحميل بيانات التواصل...'
          )}
        </span>
      </div>
    );
  }

  if (loadStatus === 'error' && !hasLoadedOnce) {
    return (
      <div
        role="alert"
        className="max-w-2xl border border-[#D8B9B6] bg-[#FAF4F3] p-6 text-center text-[#7A3530] sm:p-8"
      >
        <AlertCircle className="mx-auto h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
        <h2 className="mt-3 text-[18px] font-semibold">
          {tr(
            locale,
            'خطا در دریافت تنظیمات تماس فروشگاه',
            'Unable to load store contact settings',
            'تعذر تحميل إعدادات التواصل للمتجر'
          )}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-[13px] leading-[1.8] text-[#5C3A37]">
          {loadError}
        </p>
        <p className="mx-auto mt-2 max-w-lg text-[12px] text-[#6B4A47]">
          {tr(
            locale,
            'برای جلوگیری از بازنویسی اشتباهی اطلاعات قبلی، فرم ذخیره نمایش داده نمی‌شود.',
            'To avoid overwriting existing contact details, the edit form is locked until loading succeeds.',
            'لتجنب استبدال البيانات السابقة عن طريق الخطأ، لن يُعرض نموذج الحفظ قبل نجاح التحميل.'
          )}
        </p>
        <button
          type="button"
          onClick={() => void loadContact()}
          className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6]"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl space-y-6 border border-[#D6D1C6] bg-[#FAF9F6] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-semibold text-[#141413]">
            {tr(
              locale,
              'اطلاعات تماس فروشگاه (هماهنگ در ۳ زبان)',
              'Store Contact Settings (Trilingual Sync)',
              'إعدادات التواصل للمتجر (مزامنة ثلاثية اللغات)'
            )}
          </h2>
          <p className="mt-1.5 text-[13px] leading-[1.8] text-[#58554F]">
            {tr(
              locale,
              'هر تغییری در این بخش، هم‌زمان در بخش تماس صفحه اصلی (فارسی، انگلیسی و عربی) و صفحه تأیید و پیگیری سفارش‌ها نمایش داده می‌شود.',
              'Every change saved here immediately updates the homepage Contact section across Persian, English, and Arabic, plus order confirmation and tracking pages.',
              'أي تغيير يُحفظ هنا يتحدث فوراً في قسم التواصل بالصفحة الرئيسية (الفارسية، الإنجليزية، العربية) وفي صفحات تأكيد الطلبات وتتبعها.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TranslationStatusBadge report={translationReport} />
          <button
            type="button"
            disabled={loadStatus === 'loading' || saving}
            onClick={() => void loadContact()}
            aria-label={tr(locale, 'بازخوانی اطلاعات تماس', 'Reload contact settings', 'إعادة تحميل بيانات التواصل')}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] text-[#141413] hover:border-[#141413] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loadStatus === 'loading' ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loadStatus === 'error' && loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadContact()}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#7A3530] bg-[#FAF9F6] px-3 text-[12px] font-medium text-[#7A3530] hover:bg-[#7A3530] hover:text-[#FAF9F6]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة المحاولة')}</span>
          </button>
        </div>
      )}

      {loadStatus === 'empty' && (
        <div
          role="status"
          className="flex items-start gap-2.5 border border-[#D4C7B2] bg-[#EFECE5] px-4 py-3 text-[13px] text-[#3F392F]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7B6343]" aria-hidden="true" />
          <span>
            {tr(
              locale,
              'هنوز اطلاعات تماسی در پایگاه داده ثبت نشده است. با تکمیل و ذخیره فرم زیر، اطلاعات اولیه ایجاد می‌شود.',
              'No store contact settings are saved yet. Submit the form below to create the initial record.',
              'لا توجد بيانات تواصل محفوظة بعد. أكمل النموذج أدناه واحفظه لإنشاء السجل الأولي.'
            )}
          </span>
        </div>
      )}

      {translationReport.issues.length > 0 && (
        <div className="border border-[#9C815D]/40 bg-[#F7F1E6] px-4 py-3 text-[12px] text-[#5E492D]">
          <ul className="list-disc space-y-1 ps-4">
            {translationReport.issues.map((issue, idx) => (
              <li key={`${issue.field}-${issue.locale}-${idx}`}>
                {formatIssueReason(issue, locale)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset disabled={!canSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sc-phone" className="block text-[12px] font-medium">
            {tr(locale, 'شماره تماس', 'Phone Number', 'رقم الهاتف')}
          </label>
          <input
            id="sc-phone"
            type="tel"
            dir="ltr"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className={`${inputClass} text-start`}
          />
        </div>
        <div>
          <label htmlFor="sc-whatsapp" className="block text-[12px] font-medium">
            {tr(locale, 'شماره یا لینک واتساپ', 'WhatsApp', 'واتساب')}
          </label>
          <input
            id="sc-whatsapp"
            type="text"
            dir="ltr"
            value={form.whatsapp}
            onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
            className={`${inputClass} text-start`}
          />
        </div>
        <div>
          <label htmlFor="sc-telegram" className="block text-[12px] font-medium">
            {tr(locale, 'شناسه تلگرام', 'Telegram', 'تلغرام')}
          </label>
          <input
            id="sc-telegram"
            type="text"
            dir="ltr"
            value={form.telegram}
            onChange={(e) => setForm((p) => ({ ...p, telegram: e.target.value }))}
            className={`${inputClass} text-start`}
          />
        </div>
        <div>
          <label htmlFor="sc-email" className="block text-[12px] font-medium">
            {tr(locale, 'ایمیل پشتیبانی', 'Support Email', 'بريد الدعم الإلكتروني')}
          </label>
          <input
            id="sc-email"
            type="email"
            dir="ltr"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className={`${inputClass} text-start`}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sc-instagram" className="block text-[12px] font-medium">
            {tr(locale, 'شناسه یا لینک اینستاگرام', 'Instagram', 'إنستغرام')}
          </label>
          <input
            id="sc-instagram"
            type="text"
            dir="ltr"
            value={form.instagram}
            onChange={(e) => setForm((p) => ({ ...p, instagram: e.target.value }))}
            className={`${inputClass} text-start`}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sc-hours-fa" className="block text-[12px] font-medium">
            {tr(locale, 'ساعات پاسخ‌گویی (فارسی)', 'Working Hours (Persian)', 'ساعات العمل (الفارسية)')}
          </label>
          <input
            id="sc-hours-fa"
            type="text"
            dir="rtl"
            value={form.workingHours.fa}
            onChange={(e) =>
              setForm((p) => ({ ...p, workingHours: { ...p.workingHours, fa: e.target.value } }))
            }
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sc-hours-en" className="block text-[12px] font-medium">
            {tr(locale, 'ساعات پاسخ‌گویی (انگلیسی)', 'Working Hours (English)', 'ساعات العمل (الإنجليزية)')}
          </label>
          <input
            id="sc-hours-en"
            type="text"
            dir="ltr"
            value={form.workingHours.en}
            onChange={(e) =>
              setForm((p) => ({ ...p, workingHours: { ...p.workingHours, en: e.target.value } }))
            }
            className={`${inputClass} text-start`}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="sc-hours-ar" className="block text-[12px] font-medium">
            {tr(locale, 'ساعات پاسخ‌گویی (عربی)', 'Working Hours (Arabic)', 'ساعات العمل (العربية)')}
          </label>
          <input
            id="sc-hours-ar"
            type="text"
            dir="rtl"
            value={form.workingHours.ar}
            onChange={(e) =>
              setForm((p) => ({ ...p, workingHours: { ...p.workingHours, ar: e.target.value } }))
            }
            className={inputClass}
          />
        </div>
      </fieldset>

      {message && (
        <div
          role="status"
          className={`flex items-center gap-2 border px-4 py-3 text-[13px] ${
            message.type === 'ok'
              ? 'border-[#B9CBBF] bg-[#F2F7F3] text-[#29432F]'
              : 'border-[#D8B9B6] bg-[#FAF4F3] text-[#7A3530]'
          }`}
        >
          {message.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={!canSave}
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6] hover:bg-[#7B6343] disabled:opacity-60"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>{tr(locale, 'ذخیره اطلاعات تماس', 'Save Contact Details', 'حفظ بيانات التواصل')}</span>
      </button>
    </form>
  );
}
