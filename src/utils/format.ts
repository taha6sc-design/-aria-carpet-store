import type { CurrencyCode, Product } from '../types/commerce';
import type { Locale } from '../i18n/types';
import { getStrictLocalizedText } from './localization';

function resolveIntlLocale(locale: Locale): string {
  if (locale === 'fa') return 'fa-IR';
  if (locale === 'ar') return 'ar-EG';
  return 'en-US';
}

export function resolveCurrencyForLocale(locale: Locale): CurrencyCode {
  return locale === 'fa' ? 'IRT' : 'USD';
}

export function resolvePaymentMethodForLocale(locale: Locale): 'zarinpal' | 'offline_contact' {
  return locale === 'fa' ? 'zarinpal' : 'offline_contact';
}

export function getProductPriceForCurrency(
  product: Pick<Product, 'priceToman' | 'priceUsd'>,
  currency: CurrencyCode
): number {
  return currency === 'IRT' ? product.priceToman : product.priceUsd;
}

export function getProductPriceForLocale(
  product: Pick<Product, 'priceToman' | 'priceUsd'>,
  locale: Locale
): number {
  return getProductPriceForCurrency(product, resolveCurrencyForLocale(locale));
}

export function hasValidPriceForLocale(
  product: Pick<Product, 'priceToman' | 'priceUsd'>,
  locale: Locale
): boolean {
  const value = getProductPriceForLocale(product, locale);
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(resolveIntlLocale(locale)).format(value);
}

/**
 * Formats an explicit Toman amount using locale-appropriate digits without converting currencies.
 */
export function formatToman(amountToman: number, locale: Locale = 'fa'): string {
  const rounded = Math.round(amountToman);
  if (locale === 'en') {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(rounded)} Toman`;
  }
  const formatted = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'fa-IR', {
    maximumFractionDigits: 0,
  }).format(rounded);
  return `${formatted} تومان`;
}

/**
 * Formats an explicit USD amount without converting currencies.
 */
export function formatUsd(amountUsd: number, locale: Locale = 'en'): string {
  return new Intl.NumberFormat(resolveIntlLocale(locale), {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: amountUsd % 1 === 0 ? 0 : 2,
  }).format(amountUsd);
}

/**
 * Formats a price strictly in the given currency (no automatic currency conversion).
 */
export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode,
  locale: Locale
): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    if (locale === 'fa') return 'قیمت ثبت نشده';
    if (locale === 'ar') return 'السعر غير محدد';
    return 'Price unavailable';
  }
  return currency === 'IRT' ? formatToman(amount, locale) : formatUsd(amount, locale);
}

/**
 * Displays a product's independent price matching the active site locale:
 * - fa -> Toman (IRT)
 * - en / ar -> USD
 * Never falls back to converting from the other currency.
 */
export function formatProductPrice(
  product: Pick<Product, 'priceToman' | 'priceUsd'>,
  locale: Locale
): string {
  const currency = resolveCurrencyForLocale(locale);
  const amount = getProductPriceForCurrency(product, currency);
  return formatCurrencyAmount(amount, currency, locale);
}

/**
 * Keeps existing formatDemoPrice signature for backward compatibility inside legacy views,
 * strictly formatting USD without any conversion.
 */
export function formatDemoPrice(amountUsd: number, locale: Locale): string {
  return formatUsd(amountUsd, locale);
}

export function formatDateTime(isoOrDate: string | Date | null, locale: Locale): string {
  if (!isoOrDate) return '—';
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(resolveIntlLocale(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Returns strictly localized text for the active locale without leaking Persian into EN/AR.
 * Pass `fallback` only for neutral identifiers (e.g. SKU) or localized placeholder labels.
 */
export function getLocalizedText(
  text: { fa: string; en: string; ar: string } | string | undefined,
  locale: Locale,
  fallback = ''
): string {
  return getStrictLocalizedText(text, locale, fallback);
}

/**
 * Generates a safe ASCII slug from SKU or name for Firestore validation and clean URLs.
 */
export function slugifyValue(raw: string, fallbackPrefix = 'carpet'): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned.length >= 2) return cleaned.slice(0, 120);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${fallbackPrefix}-${rand}`;
}
