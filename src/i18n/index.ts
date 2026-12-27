import type { Direction, Locale, TranslationDictionary } from './types';
import { fa } from './locales/fa';
import { en } from './locales/en';
import { ar } from './locales/ar';

export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeName: string;
  dir: Direction;
  bcp47: string;
}

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'fa', shortLabel: 'فا', nativeName: 'فارسی', dir: 'rtl', bcp47: 'fa-IR' },
  { code: 'en', shortLabel: 'EN', nativeName: 'English', dir: 'ltr', bcp47: 'en-US' },
  { code: 'ar', shortLabel: 'ع', nativeName: 'العربية', dir: 'rtl', bcp47: 'ar-AE' },
];

export const DEFAULT_LOCALE: Locale = 'fa';

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  fa,
  en,
  ar,
};

export function getLocaleMeta(locale: Locale): LocaleMeta {
  return SUPPORTED_LOCALES.find((item) => item.code === locale) ?? SUPPORTED_LOCALES[0];
}
