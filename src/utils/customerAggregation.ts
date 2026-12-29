import type { Locale } from '../i18n/types';
import type { CurrencyCode, Order } from '../types/commerce';

export type CustomerIdentityKind = 'account' | 'guest_contact' | 'guest_single';

export interface DerivedCustomerRecord {
  /** Stable key used for React rendering and drawer selection. */
  key: string;
  /** How orders were grouped so the UI never exaggerates certainty. */
  identityKind: CustomerIdentityKind;
  /** Firebase Auth UID when orders were placed while signed in; otherwise null. */
  customerId: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  postalCode: string;
  deliveryAddress: string;
  primaryLocale: Locale;
  locales: Locale[];
  /** Always null unless a real Firestore profiles collection provides signup timestamps. */
  registeredAt: string | null;
  firstOrderAt: string;
  lastOrderAt: string;
  orderCount: number;
  paidOrderCount: number;
  cancelledOrReturnedCount: number;
  /** Strictly independent totals — never converted or summed across currencies. */
  irtOrderCount: number;
  totalIrt: number;
  usdOrderCount: number;
  totalUsd: number;
  /** Customer's own orders sorted newest to oldest. */
  orders: Order[];
}

export function normalizeSearchDigits(raw: string): string {
  return raw
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

function canonicalizeIranPhoneDigits(digits: string): string {
  if (/^989\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^00989\d{9}$/.test(digits)) return `0${digits.slice(4)}`;
  return digits;
}

function normalizePhoneKey(phone: string): string {
  const digits = canonicalizeIranPhoneDigits(normalizeSearchDigits(phone).replace(/\D/g, ''));
  return digits.length >= 7 ? digits : '';
}

function normalizeEmailKey(email: string): string {
  const trimmed = email.trim().toLowerCase();
  return trimmed.includes('@') ? trimmed : '';
}

function resolveLockedOrderCurrencyAndAmount(order: Order): { currency: CurrencyCode; amount: number } {
  const currency: CurrencyCode = order.currency || (order.locale === 'fa' ? 'IRT' : 'USD');
  const rawAmount =
    typeof order.finalAmount === 'number' && Number.isFinite(order.finalAmount) && order.finalAmount > 0
      ? order.finalAmount
      : currency === 'IRT'
        ? order.totalToman || 0
        : order.totalUsd || 0;
  const amount =
    currency === 'IRT'
      ? Math.round(Number.isFinite(rawAmount) ? rawAmount : 0)
      : Number((Number.isFinite(rawAmount) ? rawAmount : 0).toFixed(2));
  return { currency, amount };
}

function resolveCustomerIdentity(order: Order): {
  key: string;
  identityKind: CustomerIdentityKind;
} {
  const uid = typeof order.customerId === 'string' ? order.customerId.trim() : '';
  if (uid) {
    return { key: `uid:${uid}`, identityKind: 'account' };
  }

  const phoneKey = normalizePhoneKey(order.phoneNumber || '');
  if (phoneKey) {
    return { key: `guest-phone:${phoneKey}`, identityKind: 'guest_contact' };
  }

  const emailKey = normalizeEmailKey(order.email || '');
  if (emailKey) {
    return { key: `guest-email:${emailKey}`, identityKind: 'guest_contact' };
  }

  // Never merge anonymous orders that lack both valid phone and email.
  return { key: `guest-order:${order.id}`, identityKind: 'guest_single' };
}

/**
 * Aggregates real customer records strictly from existing Firestore `/orders`.
 *
 * - Authenticated users (`customerId` present) are grouped strictly by Auth UID.
 * - Guest orders (`customerId === null`) are grouped conservatively by normalized
 *   phone (or email if phone is too short). Orders without contact keys stay separate.
 * - Totals are tracked independently per currency (`IRT` vs `USD`) with zero FX conversion.
 * - `registeredAt` is intentionally `null` because the current Firestore schema has no
 *   `profiles` collection storing account signup timestamps.
 */
export function deriveCustomersFromOrders(orders: Order[]): DerivedCustomerRecord[] {
  const buckets = new Map<
    string,
    { identityKind: CustomerIdentityKind; customerId: string | null; orders: Order[] }
  >();

  for (const order of orders) {
    const { key, identityKind } = resolveCustomerIdentity(order);
    const existing = buckets.get(key);
    if (existing) {
      existing.orders.push(order);
    } else {
      const customerId =
        typeof order.customerId === 'string' && order.customerId.trim()
          ? order.customerId.trim()
          : null;
      buckets.set(key, { identityKind, customerId, orders: [order] });
    }
  }

  const records: DerivedCustomerRecord[] = [];

  for (const [key, bucket] of buckets.entries()) {
    // Newest first so latest non-empty contact info wins deterministically.
    const sortedOrders = [...bucket.orders].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );

    const latestOrder = sortedOrders[0];
    const oldestOrder = sortedOrders[sortedOrders.length - 1];

    const firstName =
      sortedOrders.find((o) => o.customerFirstName?.trim())?.customerFirstName.trim() ?? '';
    const lastName =
      sortedOrders.find((o) => o.customerLastName?.trim())?.customerLastName.trim() ?? '';
    const fullName = `${firstName} ${lastName}`.trim();
    const phoneNumber =
      sortedOrders.find((o) => o.phoneNumber?.trim())?.phoneNumber.trim() ?? '';
    const email = sortedOrders.find((o) => o.email?.trim())?.email.trim() ?? '';
    const country = sortedOrders.find((o) => o.country?.trim())?.country.trim() ?? '';
    const city = sortedOrders.find((o) => o.city?.trim())?.city.trim() ?? '';
    const postalCode =
      sortedOrders.find((o) => o.postalCode?.trim())?.postalCode.trim() ?? '';
    const deliveryAddress =
      sortedOrders.find((o) => o.deliveryAddress?.trim())?.deliveryAddress.trim() ?? '';

    const localeSet = new Set<Locale>();
    let irtOrderCount = 0;
    let totalIrt = 0;
    let usdOrderCount = 0;
    let totalUsd = 0;
    let paidOrderCount = 0;
    let cancelledOrReturnedCount = 0;

    for (const order of sortedOrders) {
      localeSet.add(order.locale);
      if (order.paymentStatus === 'paid') {
        paidOrderCount += 1;
      }
      if (order.status === 'cancelled' || order.status === 'returned') {
        cancelledOrReturnedCount += 1;
      }

      const { currency, amount } = resolveLockedOrderCurrencyAndAmount(order);
      if (currency === 'IRT') {
        irtOrderCount += 1;
        totalIrt += amount;
      } else {
        usdOrderCount += 1;
        totalUsd = Number((totalUsd + amount).toFixed(2));
      }
    }

    records.push({
      key,
      identityKind: bucket.identityKind,
      customerId: bucket.customerId,
      firstName,
      lastName,
      fullName,
      phoneNumber,
      email,
      country,
      city,
      postalCode,
      deliveryAddress,
      primaryLocale: latestOrder.locale,
      locales: Array.from(localeSet),
      registeredAt: null,
      firstOrderAt: oldestOrder.createdAt,
      lastOrderAt: latestOrder.createdAt,
      orderCount: sortedOrders.length,
      paidOrderCount,
      cancelledOrReturnedCount,
      irtOrderCount,
      totalIrt: Math.round(totalIrt),
      usdOrderCount,
      totalUsd,
      orders: sortedOrders,
    });
  }

  return records.sort((a, b) => (b.lastOrderAt || '').localeCompare(a.lastOrderAt || ''));
}

export function matchesCustomerSearch(customer: DerivedCustomerRecord, rawQuery: string): boolean {
  const q = normalizeSearchDigits(rawQuery).trim().toLowerCase();
  if (!q) return true;
  const qDigitsRaw = q.replace(/\D/g, '');
  const qDigits = canonicalizeIranPhoneDigits(qDigitsRaw);
  const phoneNormalized = normalizeSearchDigits(customer.phoneNumber).toLowerCase();
  const phoneDigitsRaw = phoneNormalized.replace(/\D/g, '');
  const phoneDigits = canonicalizeIranPhoneDigits(phoneDigitsRaw);

  if (customer.fullName.toLowerCase().includes(q)) return true;
  if (customer.email.toLowerCase().includes(q)) return true;
  if (phoneNormalized.includes(q)) return true;
  if (
    qDigitsRaw.length >= 3 &&
    (phoneDigitsRaw.includes(qDigitsRaw) ||
      (qDigits.length >= 3 && phoneDigits.includes(qDigits)))
  ) {
    return true;
  }
  if (customer.customerId && customer.customerId.toLowerCase().includes(q)) return true;
  if (
    customer.orders.some((o) =>
      (o.trackingCode || o.referenceNumber || '').toLowerCase().includes(q)
    )
  ) {
    return true;
  }
  return false;
}
