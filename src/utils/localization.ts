import type { Locale } from '../i18n/types';
import type { Category, LocalizedText, Product, StoreContactSettings } from '../types/commerce';

export type TranslationStatus = 'complete' | 'incomplete' | 'needs_review';
export type FieldTranslationState = 'ok' | 'missing' | 'needs_review';

export interface FieldTranslationIssue {
  field: string;
  label: LocalizedText;
  locale: Locale;
  state: Exclude<FieldTranslationState, 'ok'>;
  reason: 'missing' | 'persian_in_en' | 'persian_chars_in_ar' | 'untranslated_plain_text';
}

export interface TranslationReport {
  status: TranslationStatus;
  localeStates: Record<Locale, FieldTranslationState>;
  issues: FieldTranslationIssue[];
  missingLocales: Locale[];
  reviewLocales: Locale[];
  completionPercent: number;
}

export const ALL_LOCALES: readonly Locale[] = ['fa', 'en', 'ar'] as const;

export const LOCALE_SHORT_LABELS: Record<Locale, string> = {
  fa: 'FA',
  en: 'EN',
  ar: 'AR',
};

export const LOCALE_NATIVE_LABELS: Record<Locale, string> = {
  fa: 'فارسی',
  en: 'English',
  ar: 'العربية',
};

export const TRANSLATION_STATUS_LABELS: Record<TranslationStatus, LocalizedText> = {
  complete: {
    fa: 'کامل',
    en: 'Complete',
    ar: 'مكتمل',
  },
  incomplete: {
    fa: 'ناقص',
    en: 'Incomplete',
    ar: 'ناقص',
  },
  needs_review: {
    fa: 'نیازمند بررسی',
    en: 'Needs Review',
    ar: 'بحاجة إلى مراجعة',
  },
};

export const TRANSLATION_STATUS_BADGE_CLASSES: Record<TranslationStatus, string> = {
  complete: 'border-[#547A5D]/40 bg-[#EFF5F0] text-[#2F5237]',
  incomplete: 'border-[#8D4B46]/40 bg-[#F9EFEE] text-[#8D4B46]',
  needs_review: 'border-[#9C815D]/50 bg-[#F7F1E6] text-[#6B5335]',
};

export function tr(locale: Locale, fa: string, en: string, ar: string): string {
  if (locale === 'fa') return fa;
  if (locale === 'ar') return ar;
  return en;
}

const PERSIAN_ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PERSIAN_ONLY_CHARS_RE = /[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06F0-\u06F9]/; // پ چ ژ گ ک ی ۰-۹
const PERSIAN_WORDS_IN_AR_RE =
  /(^|[\s،,.\-\/()])(فرش|تومان|سانتی‌متر|سانتیمتر|شانه|تراکم|اکریلیک|ابریشم|ماشینی|دستباف|دستبافت|ویژه|تخفیف|ناموجود|رنگ|قالی|تابلوفرش|سفارشی|رایگان|نامشخص|جشنواره|تابستانه|زمستانه|بهاره|نوروز|برجسته)(?=$|[\s،,.\-\/()])/;

export function containsPersianArabicScript(value: string): boolean {
  return PERSIAN_ARABIC_SCRIPT_RE.test(value);
}

export function containsPersianOnlyChars(value: string): boolean {
  return PERSIAN_ONLY_CHARS_RE.test(value) || PERSIAN_WORDS_IN_AR_RE.test(value);
}

export function toAsciiDigits(value: string): string {
  return value
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function formatDigitsForLocale(value: string, locale: Locale): string {
  const ascii = toAsciiDigits(value);
  if (locale === 'fa') {
    return ascii.replace(/[0-9]/g, (d) => String.fromCharCode(0x06f0 + Number(d)));
  }
  if (locale === 'ar') {
    return ascii.replace(/[0-9]/g, (d) => String.fromCharCode(0x0660 + Number(d)));
  }
  return ascii;
}

/**
 * Evaluates a single string value for a specific target locale.
 */
export function getStringTranslationState(
  raw: string | undefined,
  locale: Locale
): { state: FieldTranslationState; reason?: FieldTranslationIssue['reason'] } {
  const value = (raw ?? '').trim();
  if (!value) return { state: 'missing', reason: 'missing' };
  if (locale === 'en' && containsPersianArabicScript(value)) {
    return { state: 'needs_review', reason: 'persian_in_en' };
  }
  if (locale === 'ar' && containsPersianOnlyChars(value)) {
    return { state: 'needs_review', reason: 'persian_chars_in_ar' };
  }
  return { state: 'ok' };
}

export function getFieldTranslationState(
  text: Partial<LocalizedText> | undefined,
  locale: Locale
): FieldTranslationState {
  return getStringTranslationState(text?.[locale], locale).state;
}

/**
 * Strict controlled fallback for storefront display:
 * - For `fa`: returns `fa` (never randomly replaces with `ar`; neutral fallback if empty).
 * - For `en`: returns clean `en` ONLY (rejects Persian/Arabic script leak); never leaks `fa`.
 * - For `ar`: returns clean `ar` ONLY (rejects Persian-only characters); never leaks `fa`.
 * Brand names, SKUs, and model codes may be passed via `fallback`.
 */
export function getStrictLocalizedText(
  text: Partial<LocalizedText> | string | undefined,
  locale: Locale,
  fallback = ''
): string {
  if (!text) return fallback;
  if (typeof text === 'string') {
    const trimmed = text.trim();
    if (!trimmed) return fallback;
    if (locale === 'en' && containsPersianArabicScript(trimmed)) return fallback;
    if (locale === 'ar' && containsPersianOnlyChars(trimmed)) return fallback;
    return trimmed;
  }

  const candidate = (text[locale] ?? '').trim();
  if (!candidate) return fallback;

  if (locale === 'en' && containsPersianArabicScript(candidate)) {
    return fallback;
  }
  if (locale === 'ar' && containsPersianOnlyChars(candidate)) {
    return fallback;
  }
  return candidate;
}

/**
 * Returns text intended strictly for Admin reference rows/confirmations so an admin
 * can always identify an item even when the active locale's translation hasn't been filled yet.
 */
export function getAdminReferenceText(
  text: Partial<LocalizedText> | undefined,
  locale: Locale,
  fallback = ''
): string {
  if (!text) return fallback;
  return (
    text[locale]?.trim() ||
    text.fa?.trim() ||
    text.en?.trim() ||
    text.ar?.trim() ||
    fallback
  );
}

const PATTERN_GLOSSARY: Array<{ fa: string[]; en: string; ar: string }> = [
  { fa: ['افشان', 'طرح افشان'], en: 'Afshan', ar: 'أفشان' },
  { fa: ['افشان سلطنتی'], en: 'Royal Afshan', ar: 'أفشان ملكي' },
  { fa: ['ترنج', 'لچک ترنج', 'لچک و ترنج'], en: 'Medallion (Lachak Toranj)', ar: 'ميدالية تقليدية (ترنج)' },
  { fa: ['خشتی', 'طرح خشتی'], en: 'Kheshti (Panel)', ar: 'خشتي (لوحات)' },
  { fa: ['شاه عباسی', 'طرح شاه عباسی'], en: 'Shah Abbasi', ar: 'شاه عباسي' },
  { fa: ['اسلیمی'], en: 'Islimi (Arabesque)', ar: 'إسلامي (أرابيسك)' },
  { fa: ['ختایی'], en: 'Khatayi (Floral)', ar: 'خطائي (زخارف نباتية)' },
  { fa: ['ماهی درهم', 'طرح ماهی'], en: 'Mahi (Herati)', ar: 'ماهي (هراتي)' },
  { fa: ['بته‌جقه', 'بته جقه', 'بُته‌جقه'], en: 'Boteh (Paisley)', ar: 'بوته (بيزلي)' },
  { fa: ['مدرن', 'طرح مدرن'], en: 'Modern', ar: 'عصري' },
  { fa: ['مینیمال'], en: 'Minimal', ar: 'بسيط' },
  { fa: ['وینتیج', 'کهنه‌نما', 'کهنه نما'], en: 'Vintage', ar: 'فينتاج' },
  { fa: ['فانتزی', 'طرح فانتزی'], en: 'Contemporary', ar: 'فانتازي' },
  { fa: ['کلاسیک', 'طرح کلاسیک'], en: 'Classic', ar: 'كلاسيكي' },
  { fa: ['نئوکلاسیک'], en: 'Neoclassical', ar: 'نيوكلاسيكي' },
  { fa: ['سنتی', 'طرح سنتی'], en: 'Traditional', ar: 'تقليدي' },
  { fa: ['عشایری', 'گبه'], en: 'Tribal / Gabbeh', ar: 'قبلي / جبه' },
  { fa: ['شکارگاه'], en: 'Shekargah (Hunting)', ar: 'شكاركاه (صيد)' },
  { fa: ['باغ', 'باغی'], en: 'Garden', ar: 'الحديقة' },
  { fa: ['هندسی'], en: 'Geometric', ar: 'هندسي' },
  { fa: ['ساده'], en: 'Solid', ar: 'سادة' },
  { fa: ['ابریشم‌نما', 'طرح ابریشم'], en: 'Silk-Look', ar: 'مظهر حريري' },
];

const DISCOUNT_PHRASE_MAP: Array<{ re: RegExp; en: (m: RegExpMatchArray) => string; ar: (m: RegExpMatchArray) => string }> = [
  {
    re: /^([0-9]+)\s*%\s*تخفیف$/i,
    en: (m) => `${m[1]}% Off`,
    ar: (m) => `خصم ${formatDigitsForLocale(m[1], 'ar')}٪`,
  },
  {
    re: /^تخفیف\s*([0-9]+)\s*%$/i,
    en: (m) => `${m[1]}% Off`,
    ar: (m) => `خصم ${formatDigitsForLocale(m[1], 'ar')}٪`,
  },
  {
    re: /^تخفیف\s*ویژه$/,
    en: () => 'Special Offer',
    ar: () => 'عرض خاص',
  },
  {
    re: /^فروش\s*ویژه$/,
    en: () => 'Special Sale',
    ar: () => 'تخفيض خاص',
  },
  {
    re: /^جدید$/,
    en: () => 'New',
    ar: () => 'جديد',
  },
  {
    re: /^پرفروش$/,
    en: () => 'Bestseller',
    ar: () => 'الأكثر مبيعاً',
  },
  {
    re: /^محدود$/,
    en: () => 'Limited',
    ar: () => 'محدود',
  },
];

function isPlainSpecCompatibleWithLocale(value: string, locale: Locale): boolean {
  if (locale === 'fa') return true;
  if (locale === 'en') return !containsPersianArabicScript(value);
  return !containsPersianOnlyChars(value);
}

/**
 * Formats dimensionsLabel without leaking Persian units into EN/AR.
 * Falls back to numeric `widthCm` x `lengthCm` when available.
 */
export function localizeDimensionsLabel(
  dimensionsLabel: string,
  locale: Locale,
  widthCm?: number,
  lengthCm?: number
): string {
  const raw = (dimensionsLabel ?? '').trim();
  if (raw) {
    const ascii = toAsciiDigits(raw).replace(/[×xX*]/g, ' × ').replace(/\s+/g, ' ').trim();
    if (locale === 'fa') {
      return formatDigitsForLocale(ascii, 'fa');
    }

    const translated = ascii
      .replace(/سانتی‌متر|سانتیمتر|سانتی\s*متر|سم/g, locale === 'en' ? 'cm' : 'سم')
      .replace(/متر\s*مربع|متری/g, locale === 'en' ? 'm²' : 'م²')
      .replace(/متر/g, locale === 'en' ? 'm' : 'م')
      .replace(/تومان/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (isPlainSpecCompatibleWithLocale(translated, locale)) {
      return locale === 'ar' ? formatDigitsForLocale(translated, 'ar') : translated;
    }
  }

  if (widthCm && widthCm > 0 && lengthCm && lengthCm > 0) {
    const sizeStr = `${widthCm} × ${lengthCm}`;
    if (locale === 'fa') return `${formatDigitsForLocale(sizeStr, 'fa')} سانتی‌متر`;
    if (locale === 'ar') return `${formatDigitsForLocale(sizeStr, 'ar')} سم`;
    return `${sizeStr} cm`;
  }

  return '';
}

/**
 * Formats carpet reedCount (`شانه`) cleanly across fa/en/ar.
 */
export function localizeReedCount(value: string, locale: Locale): string {
  const raw = (value ?? '').trim();
  if (!raw) return '';
  if (locale === 'fa') return formatDigitsForLocale(raw, 'fa');

  const ascii = toAsciiDigits(raw);
  const replaced = ascii
    .replace(/شانه/g, locale === 'en' ? 'Reed' : 'مشط')
    .replace(/رج/g, locale === 'en' ? 'Raj' : 'رج')
    .replace(/\s+/g, ' ')
    .trim();

  const isCleanArUnit =
    locale !== 'ar' ||
    /^(?:[\d\sA-Za-z.\-\/(),×]+|مشط|رج)+$/.test(replaced);

  if (isPlainSpecCompatibleWithLocale(replaced, locale) && isCleanArUnit) {
    return locale === 'ar' ? formatDigitsForLocale(replaced, 'ar') : replaced;
  }
  const numOnly = ascii.match(/\d+/);
  if (numOnly) {
    return locale === 'en'
      ? `${numOnly[0]} Reed`
      : `${formatDigitsForLocale(numOnly[0], 'ar')} مشط`;
  }
  return '';
}

/**
 * Formats carpet density (`تراکم`) cleanly across fa/en/ar.
 */
export function localizeDensity(value: string, locale: Locale): string {
  const raw = (value ?? '').trim();
  if (!raw) return '';
  if (locale === 'fa') return formatDigitsForLocale(raw, 'fa');

  const ascii = toAsciiDigits(raw);
  const replaced = ascii
    .replace(/تراکم/g, locale === 'en' ? 'Density' : 'كثافة')
    .replace(/\s+/g, ' ')
    .trim();

  const isCleanArUnit =
    locale !== 'ar' ||
    /^(?:[\d\sA-Za-z.\-\/(),×]+|كثافة)+$/.test(replaced);

  if (isPlainSpecCompatibleWithLocale(replaced, locale) && isCleanArUnit) {
    return locale === 'ar' ? formatDigitsForLocale(replaced, 'ar') : replaced;
  }
  const numOnly = ascii.match(/\d+/);
  if (numOnly) {
    return locale === 'en'
      ? `${numOnly[0]} Density`
      : `${formatDigitsForLocale(numOnly[0], 'ar')} كثافة`;
  }
  return '';
}

/**
 * Localizes standard carpet pattern names using a domain glossary without leaking Persian.
 */
export function localizePattern(value: string, locale: Locale): string {
  const raw = (value ?? '').trim();
  if (!raw) return '';
  if (locale === 'fa') return raw;

  const normalized = raw.replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
  for (const entry of PATTERN_GLOSSARY) {
    if (
      entry.fa.some(
        (candidate) => candidate.replace(/\u200c/g, ' ').trim() === normalized
      )
    ) {
      return locale === 'en' ? entry.en : entry.ar;
    }
  }

  return isPlainSpecCompatibleWithLocale(raw, locale) ? raw : '';
}

/**
 * Localizes discount badges (`۲۰٪ تخفیف` -> `20% Off` / `خصم ٢٠٪`) without leaking Persian.
 */
export function localizeDiscountLabel(value: string, locale: Locale): string {
  const raw = (value ?? '').trim();
  const defaultLabel = tr(locale, 'تخفیف ویژه', 'Special Offer', 'عرض خاص');
  if (!raw) return defaultLabel;
  if (locale === 'fa') return formatDigitsForLocale(raw, 'fa');

  const ascii = toAsciiDigits(raw).replace(/٪/g, '%').replace(/\s+/g, ' ').trim();
  for (const rule of DISCOUNT_PHRASE_MAP) {
    const match = ascii.match(rule.re);
    if (match) return locale === 'en' ? rule.en(match) : rule.ar(match);
  }

  if (isPlainSpecCompatibleWithLocale(ascii, locale)) {
    return locale === 'ar' ? formatDigitsForLocale(ascii, 'ar') : ascii;
  }

  const pct = ascii.match(/(\d{1,2})\s*%/);
  if (pct) {
    return locale === 'en'
      ? `${pct[1]}% Off`
      : `خصم ${formatDigitsForLocale(pct[1], 'ar')}٪`;
  }

  return defaultLabel;
}

/**
 * Returns a clean image alt text guaranteed not to leak Persian into EN/AR.
 */
export function localizeImageAlt(
  imageAlt: string | undefined,
  fallbackTitle: string,
  locale: Locale
): string {
  const raw = (imageAlt ?? '').trim();
  if (raw && isPlainSpecCompatibleWithLocale(raw, locale)) {
    return raw;
  }
  return fallbackTitle;
}

interface FieldCheckSpec {
  field: string;
  label: LocalizedText;
  value: Partial<LocalizedText> | undefined;
  required: boolean;
}

function buildReportFromFields(
  fields: FieldCheckSpec[],
  plainTextWarnings: FieldTranslationIssue[] = []
): TranslationReport {
  const issues: FieldTranslationIssue[] = [];
  const localeStates: Record<Locale, FieldTranslationState> = {
    fa: 'ok',
    en: 'ok',
    ar: 'ok',
  };

  let totalChecks = 0;
  let passedChecks = 0;

  for (const spec of fields) {
    const hasAnyValue = ALL_LOCALES.some((loc) => Boolean(spec.value?.[loc]?.trim()));
    if (!spec.required && !hasAnyValue) continue;

    for (const loc of ALL_LOCALES) {
      totalChecks += 1;
      const check = getStringTranslationState(spec.value?.[loc], loc);
      if (check.state === 'ok') {
        passedChecks += 1;
      } else {
        issues.push({
          field: spec.field,
          label: spec.label,
          locale: loc,
          state: check.state,
          reason: check.reason ?? 'missing',
        });
        if (check.state === 'missing') {
          localeStates[loc] = 'missing';
        } else if (localeStates[loc] === 'ok') {
          localeStates[loc] = 'needs_review';
        }
      }
    }
  }

  for (const warning of plainTextWarnings) {
    issues.push(warning);
    if (localeStates[warning.locale] === 'ok') {
      localeStates[warning.locale] = 'needs_review';
    }
  }

  const missingLocales = ALL_LOCALES.filter((loc) => localeStates[loc] === 'missing');
  const reviewLocales = ALL_LOCALES.filter((loc) => localeStates[loc] === 'needs_review');

  const status: TranslationStatus =
    missingLocales.length > 0
      ? 'incomplete'
      : reviewLocales.length > 0
        ? 'needs_review'
        : 'complete';

  const completionPercent =
    totalChecks === 0 ? 100 : Math.round((passedChecks / totalChecks) * 100);

  return {
    status,
    localeStates,
    issues,
    missingLocales,
    reviewLocales,
    completionPercent,
  };
}

/**
 * Evaluates full trilingual sync status of a Product.
 * Also flags plain-string specs (`pattern`, `reedCount`, `density`, `dimensionsLabel`, `discountLabel`)
 * if they contain Persian free text that cannot be safely localized for EN/AR.
 */
export function evaluateProductTranslation(product: Pick<
  Product,
  | 'name'
  | 'description'
  | 'material'
  | 'color'
  | 'pattern'
  | 'reedCount'
  | 'density'
  | 'dimensionsLabel'
  | 'widthCm'
  | 'lengthCm'
  | 'badge'
  | 'discountLabel'
>): TranslationReport {
  const plainWarnings: FieldTranslationIssue[] = [];

  const checkPlain = (
    field: string,
    label: LocalizedText,
    raw: string,
    localizeFn: (v: string, loc: Locale) => string
  ) => {
    const trimmed = (raw ?? '').trim();
    if (!trimmed) return;
    if (containsPersianArabicScript(trimmed)) {
      if (!localizeFn(trimmed, 'en')) {
        plainWarnings.push({
          field,
          label,
          locale: 'en',
          state: 'needs_review',
          reason: 'untranslated_plain_text',
        });
      }
    }
    if (containsPersianOnlyChars(trimmed)) {
      if (!localizeFn(trimmed, 'ar')) {
        plainWarnings.push({
          field,
          label,
          locale: 'ar',
          state: 'needs_review',
          reason: 'untranslated_plain_text',
        });
      }
    }
  };

  checkPlain(
    'pattern',
    { fa: 'طرح فرش', en: 'Pattern', ar: 'النقشة' },
    product.pattern,
    localizePattern
  );
  checkPlain(
    'reedCount',
    { fa: 'شانه', en: 'Reed count', ar: 'عدد المشط' },
    product.reedCount,
    localizeReedCount
  );
  checkPlain(
    'density',
    { fa: 'تراکم', en: 'Density', ar: 'الكثافة' },
    product.density,
    localizeDensity
  );
  checkPlain(
    'dimensionsLabel',
    { fa: 'برچسب ابعاد', en: 'Dimensions label', ar: 'تسمية المقاس' },
    product.dimensionsLabel,
    (v, loc) => localizeDimensionsLabel(v, loc, product.widthCm, product.lengthCm)
  );
  if (product.badge === 'discount' && product.discountLabel.trim()) {
    const trimmed = product.discountLabel.trim();
    const defaultEn = tr('en', 'تخفیف ویژه', 'Special Offer', 'عرض خاص');
    const defaultAr = tr('ar', 'تخفیف ویژه', 'Special Offer', 'عرض خاص');
    if (containsPersianArabicScript(trimmed) && localizeDiscountLabel(trimmed, 'en') === defaultEn) {
      plainWarnings.push({
        field: 'discountLabel',
        label: { fa: 'برچسب تخفیف', en: 'Discount label', ar: 'وسم الخصم' },
        locale: 'en',
        state: 'needs_review',
        reason: 'untranslated_plain_text',
      });
    }
    if (containsPersianOnlyChars(trimmed) && localizeDiscountLabel(trimmed, 'ar') === defaultAr) {
      plainWarnings.push({
        field: 'discountLabel',
        label: { fa: 'برچسب تخفیف', en: 'Discount label', ar: 'وسم الخصم' },
        locale: 'ar',
        state: 'needs_review',
        reason: 'untranslated_plain_text',
      });
    }
  }

  return buildReportFromFields(
    [
      {
        field: 'name',
        label: { fa: 'نام فرش', en: 'Name', ar: 'الاسم' },
        value: product.name,
        required: true,
      },
      {
        field: 'description',
        label: { fa: 'توضیحات', en: 'Description', ar: 'الوصف' },
        value: product.description,
        required: false,
      },
      {
        field: 'material',
        label: { fa: 'جنس / الیاف', en: 'Material', ar: 'الخامة' },
        value: product.material,
        required: false,
      },
      {
        field: 'color',
        label: { fa: 'رنگ', en: 'Color', ar: 'اللون' },
        value: product.color,
        required: false,
      },
    ],
    plainWarnings
  );
}

/**
 * Evaluates full trilingual sync status of a Category.
 */
export function evaluateCategoryTranslation(
  category: Pick<Category, 'name' | 'description'>
): TranslationReport {
  return buildReportFromFields([
    {
      field: 'name',
      label: { fa: 'نام دسته‌بندی', en: 'Category name', ar: 'اسم الفئة' },
      value: category.name,
      required: true,
    },
    {
      field: 'description',
      label: { fa: 'توضیحات دسته‌بندی', en: 'Description', ar: 'الوصف' },
      value: category.description,
      required: false,
    },
  ]);
}

/**
 * Evaluates trilingual sync status of StoreContactSettings (`workingHours`).
 */
export function evaluateStoreContactTranslation(
  contact: Pick<StoreContactSettings, 'workingHours'>
): TranslationReport {
  return buildReportFromFields([
    {
      field: 'workingHours',
      label: { fa: 'ساعات کاری', en: 'Working hours', ar: 'ساعات العمل' },
      value: contact.workingHours,
      required: false,
    },
  ]);
}

export function formatIssueReason(
  issue: FieldTranslationIssue,
  locale: Locale
): string {
  const fieldLabel = issue.label[locale];
  const targetLang = LOCALE_NATIVE_LABELS[issue.locale];
  if (issue.reason === 'missing') {
    return tr(
      locale,
      `${fieldLabel} (${targetLang}) خالی است`,
      `${fieldLabel} (${targetLang}) is missing`,
      `${fieldLabel} (${targetLang}) مفقود`
    );
  }
  if (issue.reason === 'persian_in_en') {
    return tr(
      locale,
      `${fieldLabel} (انگلیسی) شامل متن فارسی/عربی است`,
      `${fieldLabel} (EN) contains Persian/Arabic script`,
      `${fieldLabel} (EN) يحتوي على نص فارسي أو عربي`
    );
  }
  if (issue.reason === 'persian_chars_in_ar') {
    return tr(
      locale,
      `${fieldLabel} (عربی) شامل حروف یا واژگان فارسی است`,
      `${fieldLabel} (AR) contains Persian-specific characters/words`,
      `${fieldLabel} (AR) يحتوي على أحرف أو كلمات فارسية`
    );
  }
  return tr(
    locale,
    `${fieldLabel} در نسخه ${targetLang} بدون معادل متنی نمایش داده نمی‌شود`,
    `${fieldLabel} has no ${targetLang} equivalent (hidden from ${LOCALE_SHORT_LABELS[issue.locale]})`,
    `${fieldLabel} لا يحتوي على مقابل ${targetLang} (مخفي في النسخة ${LOCALE_SHORT_LABELS[issue.locale]})`
  );
}
