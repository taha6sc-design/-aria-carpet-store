import type { Locale } from '../i18n/types';

function resolveIntlLocale(locale: Locale): string {
  if (locale === 'fa') return 'fa-IR';
  if (locale === 'ar') return 'ar-EG';
  return 'en-US';
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(resolveIntlLocale(locale)).format(value);
}

/**
 * Formats demonstration catalog prices consistently per active locale.
 * Amounts are explicitly demo display values denominated in USD.
 */
export function formatDemoPrice(amountUsd: number, locale: Locale): string {
  const formatted = new Intl.NumberFormat(resolveIntlLocale(locale), {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amountUsd);

  return formatted;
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
