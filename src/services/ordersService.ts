import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, retryOnTransientOffline } from '../lib/firebase';
import type { Locale } from '../i18n/types';
import type {
  CartItem,
  CurrencyCode,
  LocalizedText,
  Order,
  OrderItem,
  OrderStatus,
  OrderTracking,
  OrderTrackingItem,
  PaymentMethod,
  PaymentStatus,
  Product,
} from '../types/commerce';
import {
  getProductPriceForCurrency,
  resolveCurrencyForLocale,
  resolvePaymentMethodForLocale,
} from '../utils/format';

const ORDERS_COLLECTION = 'orders';
const TRACKING_COLLECTION = 'orderTracking';
const TRACKING_CODE_PATTERN = /^ARIA-[0-9]{8}-[A-HJ-NP-Z2-9]{8}$/;

/** Matches firestore.rules orders/{orderId} adminNotes max length. */
export const ORDER_ADMIN_NOTES_MAX = 3000;

export interface SubmitOrderInput {
  customerId: string | null;
  customerFirstName: string;
  customerLastName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  postalCode?: string;
  deliveryAddress: string;
  additionalNotes: string;
  cartItems: CartItem[];
  catalogProducts: Product[];
  locale: Locale;
}

export interface ZarinpalStatus {
  configured: boolean;
  sandbox: boolean;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapLocalized(raw: unknown): LocalizedText {
  const obj = (raw ?? {}) as Partial<LocalizedText>;
  return {
    fa: typeof obj.fa === 'string' ? obj.fa : '',
    en: typeof obj.en === 'string' ? obj.en : '',
    ar: typeof obj.ar === 'string' ? obj.ar : '',
  };
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  const locale = (data.locale === 'en' || data.locale === 'ar' ? data.locale : 'fa') as Locale;
  const currency = (data.currency === 'IRT' || data.currency === 'USD'
    ? data.currency
    : locale === 'fa'
      ? 'IRT'
      : 'USD') as CurrencyCode;
  const paymentMethod = (data.paymentMethod === 'zarinpal' ||
  data.paymentMethod === 'offline_contact'
    ? data.paymentMethod
    : locale === 'fa'
      ? 'zarinpal'
      : 'offline_contact') as PaymentMethod;
  const paymentStatus = (['unpaid', 'paid', 'failed', 'not_required'].includes(
    String(data.paymentStatus)
  )
    ? data.paymentStatus
    : paymentMethod === 'zarinpal'
      ? 'unpaid'
      : 'not_required') as PaymentStatus;
  const status = (data.status as OrderStatus) || (paymentMethod === 'zarinpal' ? 'pending_confirmation' : 'pending_review');
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: OrderItem[] = rawItems.map((entry, idx) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    return {
      id: typeof item.id === 'string' ? item.id : `${id}-item-${idx + 1}`,
      orderId: id,
      productId: typeof item.productId === 'string' ? item.productId : '',
      sku: typeof item.sku === 'string' ? item.sku : '',
      productName: mapLocalized(item.productName),
      productSlug: typeof item.productSlug === 'string' ? item.productSlug : '',
      imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : '',
      dimensionsLabel: typeof item.dimensionsLabel === 'string' ? item.dimensionsLabel : '',
      unitPrice: typeof item.unitPrice === 'number' ? item.unitPrice : 0,
      unitPriceToman: typeof item.unitPriceToman === 'number' ? item.unitPriceToman : 0,
      unitPriceUsd: typeof item.unitPriceUsd === 'number' ? item.unitPriceUsd : 0,
      quantity: typeof item.quantity === 'number' ? item.quantity : 1,
      lineTotal: typeof item.lineTotal === 'number' ? item.lineTotal : 0,
      lineTotalToman: typeof item.lineTotalToman === 'number' ? item.lineTotalToman : 0,
      lineTotalUsd: typeof item.lineTotalUsd === 'number' ? item.lineTotalUsd : 0,
    };
  });

  const trackingCode =
    typeof data.trackingCode === 'string'
      ? data.trackingCode
      : typeof data.referenceNumber === 'string'
        ? data.referenceNumber
        : id;

  return {
    id,
    trackingCode,
    referenceNumber: trackingCode,
    customerId: typeof data.customerId === 'string' ? data.customerId : null,
    customerFirstName: typeof data.customerFirstName === 'string' ? data.customerFirstName : '',
    customerLastName: typeof data.customerLastName === 'string' ? data.customerLastName : '',
    phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : '',
    email: typeof data.email === 'string' ? data.email : '',
    country: typeof data.country === 'string' ? data.country : '',
    city: typeof data.city === 'string' ? data.city : '',
    postalCode: typeof data.postalCode === 'string' ? data.postalCode : '',
    deliveryAddress: typeof data.deliveryAddress === 'string' ? data.deliveryAddress : '',
    additionalNotes: typeof data.additionalNotes === 'string' ? data.additionalNotes : '',
    items,
    locale,
    currency,
    paymentMethod,
    paymentStatus,
    subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
    shippingCost: typeof data.shippingCost === 'number' ? data.shippingCost : 0,
    discountAmount: typeof data.discountAmount === 'number' ? data.discountAmount : 0,
    finalAmount: typeof data.finalAmount === 'number' ? data.finalAmount : 0,
    subtotalToman: typeof data.subtotalToman === 'number' ? data.subtotalToman : 0,
    totalToman: typeof data.totalToman === 'number' ? data.totalToman : 0,
    subtotalUsd: typeof data.subtotalUsd === 'number' ? data.subtotalUsd : 0,
    totalUsd: typeof data.totalUsd === 'number' ? data.totalUsd : 0,
    shippingNote: mapLocalized(data.shippingNote),
    status,
    transactionRef: typeof data.transactionRef === 'string' ? data.transactionRef : '',
    paymentAuthority: typeof data.paymentAuthority === 'string' ? data.paymentAuthority : '',
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : '',
    isDemo: false,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapTrackingDoc(trackingCode: string, data: Record<string, unknown>): OrderTracking {
  const locale = (data.locale === 'en' || data.locale === 'ar' ? data.locale : 'fa') as Locale;
  const currency = (data.currency === 'IRT' || data.currency === 'USD'
    ? data.currency
    : locale === 'fa'
      ? 'IRT'
      : 'USD') as CurrencyCode;
  const paymentMethod = (data.paymentMethod === 'zarinpal' ||
  data.paymentMethod === 'offline_contact'
    ? data.paymentMethod
    : locale === 'fa'
      ? 'zarinpal'
      : 'offline_contact') as PaymentMethod;
  const paymentStatus = (['unpaid', 'paid', 'failed', 'not_required'].includes(
    String(data.paymentStatus)
  )
    ? data.paymentStatus
    : paymentMethod === 'zarinpal'
      ? 'unpaid'
      : 'not_required') as PaymentStatus;
  const rawItems = Array.isArray(data.itemsSummary) ? data.itemsSummary : [];
  const itemsSummary: OrderTrackingItem[] = rawItems.map((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    return {
      sku: typeof item.sku === 'string' ? item.sku : '',
      productName: mapLocalized(item.productName),
      quantity: typeof item.quantity === 'number' ? item.quantity : 1,
      lineTotal: typeof item.lineTotal === 'number' ? item.lineTotal : 0,
    };
  });

  return {
    orderId: typeof data.orderId === 'string' ? data.orderId : '',
    trackingCode,
    locale,
    currency,
    paymentMethod,
    paymentStatus,
    status: (data.status as OrderStatus) || (paymentMethod === 'zarinpal' ? 'pending_confirmation' : 'pending_review'),
    finalAmount: typeof data.finalAmount === 'number' ? data.finalAmount : 0,
    itemsSummary,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

/**
 * Generates an unpredictable random tracking code separate from internal order ID.
 */
export function generateOrderTrackingCode(): string {
  const now = new Date();
  const y = String(now.getUTCFullYear());
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `ARIA-${y}${m}${d}-${suffix}`;
}

export const ordersService = {
  /**
   * Atomically creates both the private /orders/{orderId} document and the PII-free
   * /orderTracking/{trackingCode} public projection in Firestore.
   */
  async createOrderSnapshot(input: SubmitOrderInput): Promise<Order> {
    if (!input.cartItems.length) {
      throw new Error('EMPTY_CART');
    }

    const orderId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const trackingCode = generateOrderTrackingCode();

    const currency = resolveCurrencyForLocale(input.locale);
    const paymentMethod = resolvePaymentMethodForLocale(input.locale);
    const paymentStatus: PaymentStatus =
      paymentMethod === 'zarinpal' ? 'unpaid' : 'not_required';
    const orderStatus: OrderStatus =
      paymentMethod === 'zarinpal' ? 'pending_confirmation' : 'pending_review';

    const productMap = new Map(input.catalogProducts.map((p) => [p.id, p]));

    const orderItems: OrderItem[] = input.cartItems.map((cartItem, idx) => {
      const product = productMap.get(cartItem.productId);
      if (!product || !product.isActive) {
        throw new Error('PRODUCT_NOT_FOUND');
      }
      if (product.availability === 'out_of_stock' || cartItem.quantity > product.stockQuantity) {
        throw new Error('INSUFFICIENT_STOCK');
      }
      const unitPrice = getProductPriceForCurrency(product, currency);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw new Error('CURRENCY_PRICE_UNSET');
      }

      const lineTotal =
        currency === 'IRT'
          ? Math.round(unitPrice) * cartItem.quantity
          : Number((unitPrice * cartItem.quantity).toFixed(2));

      return {
        id: `${orderId}-item-${idx + 1}`,
        orderId,
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: product.mainImageUrl,
        dimensionsLabel: product.dimensionsLabel,
        unitPrice,
        unitPriceToman: currency === 'IRT' ? product.priceToman : 0,
        unitPriceUsd: currency === 'USD' ? product.priceUsd : 0,
        quantity: cartItem.quantity,
        lineTotal,
        lineTotalToman: currency === 'IRT' ? product.priceToman * cartItem.quantity : 0,
        lineTotalUsd: currency === 'USD' ? Number((product.priceUsd * cartItem.quantity).toFixed(2)) : 0,
      };
    });

    const subtotal =
      currency === 'IRT'
        ? Math.round(orderItems.reduce((sum, item) => sum + item.lineTotal, 0))
        : Number(orderItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));

    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      throw new Error('CURRENCY_PRICE_UNSET');
    }

    const subtotalToman = currency === 'IRT' ? subtotal : 0;
    const subtotalUsd = currency === 'USD' ? subtotal : 0;

    const shippingNote: LocalizedText = {
      fa: 'هزینه ارسال پس از تأیید نهایی موجودی و مقصد توسط تیم آریا کارپت اعلام می‌شود.',
      en: 'Shipping cost is confirmed by the ARIA CARPET team after verifying destination and availability.',
      ar: 'تُحدّد تكلفة الشحن بعد تأكيد التوفر والوجهة من قِبل فريق آريا كاربت.',
    };

    const orderPayload = {
      trackingCode,
      referenceNumber: trackingCode,
      customerId: input.customerId,
      customerFirstName: input.customerFirstName.trim().slice(0, 100),
      customerLastName: input.customerLastName.trim().slice(0, 100),
      phoneNumber: input.phoneNumber.trim().slice(0, 40),
      email: input.email.trim().slice(0, 160),
      country: input.country.trim().slice(0, 100),
      city: input.city.trim().slice(0, 100),
      postalCode: (input.postalCode ?? '').trim().slice(0, 32),
      deliveryAddress: input.deliveryAddress.trim().slice(0, 1000),
      additionalNotes: input.additionalNotes.trim().slice(0, 1500),
      items: orderItems,
      locale: input.locale,
      currency,
      paymentMethod,
      paymentStatus,
      subtotal,
      shippingCost: 0,
      discountAmount: 0,
      finalAmount: subtotal,
      subtotalToman,
      totalToman: subtotalToman,
      subtotalUsd,
      totalUsd: subtotalUsd,
      shippingNote,
      status: orderStatus,
      transactionRef: '',
      paymentAuthority: '',
      adminNotes: '',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const itemsSummary: OrderTrackingItem[] = orderItems.map((item) => ({
      sku: item.sku,
      productName: item.productName,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    }));

    const trackingPayload = {
      orderId,
      trackingCode,
      locale: input.locale,
      currency,
      paymentMethod,
      paymentStatus,
      status: orderStatus,
      finalAmount: subtotal,
      itemsSummary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, ORDERS_COLLECTION, orderId), orderPayload);
      batch.set(doc(db, TRACKING_COLLECTION, trackingCode), trackingPayload);
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${ORDERS_COLLECTION}/${orderId}`);
    }

    const now = new Date().toISOString();
    return {
      id: orderId,
      ...orderPayload,
      createdAt: now,
      updatedAt: now,
    };
  },

  /** Signed-in customer query: strictly loads only the current user's orders. */
  async listForCustomer(customerId: string): Promise<Order[]> {
    try {
      const q = query(
        collection(db, ORDERS_COLLECTION),
        where('customerId', '==', customerId)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
    }
  },

  /** Admin query: loads all orders across all customers & languages. */
  async listForAdmin(): Promise<Order[]> {
    try {
      const snap = await getDocs(collection(db, ORDERS_COLLECTION));
      return snap.docs
        .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
    }
  },

  /** Public PII-free single-document lookup by exact trackingCode. */
  async findPublicTracking(referenceNumber: string): Promise<OrderTracking | null> {
    const normalized = referenceNumber.trim().toUpperCase();
    if (!TRACKING_CODE_PATTERN.test(normalized)) return null;
    try {
      const snap = await retryOnTransientOffline(() =>
        getDoc(doc(db, TRACKING_COLLECTION, normalized))
      );
      if (!snap.exists()) return null;
      return mapTrackingDoc(snap.id, snap.data() as Record<string, unknown>);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `${TRACKING_COLLECTION}/${normalized}`);
    }
  },

  /** Admin atomic update: syncs order status across both private order and public tracking docs. */
  async updateStatusAdmin(order: Order, nextStatus: OrderStatus): Promise<Order> {
    const trackingCode = order.trackingCode || order.referenceNumber;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, ORDERS_COLLECTION, order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      if (TRACKING_CODE_PATTERN.test(trackingCode)) {
        batch.update(doc(db, TRACKING_COLLECTION, trackingCode), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return {
        ...order,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${ORDERS_COLLECTION}/${order.id}`);
    }
  },

  /**
   * Admin-only update for private internal notes stored on /orders/{orderId}.
   * Never writes to the public /orderTracking projection.
   */
  async updateAdminNotesAdmin(order: Order, adminNotes: string): Promise<Order> {
    const trimmed = adminNotes.trim();
    if (trimmed.length > ORDER_ADMIN_NOTES_MAX) {
      throw new Error('ADMIN_NOTES_TOO_LONG');
    }
    try {
      await updateDoc(doc(db, ORDERS_COLLECTION, order.id), {
        adminNotes: trimmed,
        updatedAt: serverTimestamp(),
      });
      return {
        ...order,
        adminNotes: trimmed,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${ORDERS_COLLECTION}/${order.id}`);
    }
  },

  /** Checks whether the backend Zarinpal gateway is configured (never exposes secrets). */
  async getZarinpalStatus(): Promise<ZarinpalStatus> {
    try {
      const res = await fetch('/api/payments/zarinpal/status');
      if (!res.ok) return { configured: false, sandbox: false };
      const data = (await res.json()) as Partial<ZarinpalStatus>;
      return {
        configured: Boolean(data.configured),
        sandbox: Boolean(data.sandbox),
      };
    } catch {
      return { configured: false, sandbox: false };
    }
  },

  /**
   * Requests a Zarinpal payment URL from our backend server.
   * Deliberately sends ONLY orderId — the server reads the authoritative Toman amount.
   */
  async requestZarinpalPayment(orderId: string): Promise<{ paymentUrl: string; authority: string }> {
    const res = await fetch('/api/payments/zarinpal/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      paymentUrl?: string;
      authority?: string;
      error?: string;
    };
    if (!res.ok || !data.paymentUrl || !data.authority) {
      throw new Error(data.error || 'ZARINPAL_REQUEST_FAILED');
    }
    return { paymentUrl: data.paymentUrl, authority: data.authority };
  },
};
