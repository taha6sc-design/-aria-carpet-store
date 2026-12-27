import type { Locale } from '../i18n/types';
import type { CartItem, Order, OrderItem, OrderStatus } from '../types/commerce';
import { productsService } from './productsService';

const ORDERS_STORAGE_KEY = 'aria-carpet-demo-orders-v1';

export interface SubmitOrderInput {
  customerId: string | null;
  customerFirstName: string;
  customerLastName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  deliveryAddress: string;
  additionalNotes: string;
  cartItems: CartItem[];
  locale: Locale;
}

function generateOrderReference(): string {
  const now = new Date();
  const y = String(now.getUTCFullYear());
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `ARIA-${y}${m}${d}-${suffix}`;
}

/**
 * Demo orders service layer.
 * Stores submitted orders in localStorage strictly for demonstration mode (no payment gateway).
 * Never claims orders are persisted in a production database.
 */
export const ordersService = {
  loadAll(): Order[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Order[]) : [];
    } catch {
      return [];
    }
  },

  saveAll(orders: Order[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore quota errors
    }
  },

  async createDemoOrder(input: SubmitOrderInput): Promise<Order> {
    const orderId =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `demo-order-${Date.now()}`;
    const now = new Date().toISOString();

    const orderItems: OrderItem[] = input.cartItems.map((cartItem, idx) => {
      const product = productsService.getByIdSync(cartItem.productId);
      if (!product) {
        throw new Error('PRODUCT_NOT_FOUND');
      }
      if (product.availability === 'out_of_stock' || cartItem.quantity > product.stockQuantity) {
        throw new Error('INSUFFICIENT_STOCK');
      }
      return {
        id: `${orderId}-item-${idx + 1}`,
        orderId,
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        productSlug: product.slug,
        imageUrl: product.mainImageUrl,
        dimensionsLabel: product.dimensionsLabel,
        unitPriceUsd: product.priceUsd,
        quantity: cartItem.quantity,
        lineTotalUsd: product.priceUsd * cartItem.quantity,
      };
    });

    const subtotalUsd = orderItems.reduce((sum, item) => sum + item.lineTotalUsd, 0);

    const newOrder: Order = {
      id: orderId,
      referenceNumber: generateOrderReference(),
      customerId: input.customerId,
      customerFirstName: input.customerFirstName.trim(),
      customerLastName: input.customerLastName.trim(),
      phoneNumber: input.phoneNumber.trim(),
      email: input.email.trim(),
      country: input.country.trim(),
      city: input.city.trim(),
      deliveryAddress: input.deliveryAddress.trim(),
      additionalNotes: input.additionalNotes.trim(),
      items: orderItems,
      subtotalUsd,
      shippingNote: {
        fa: 'هزینه ارسال پس از تأیید نهایی موجودی و مقصد توسط تیم آریا کارپت اعلام می‌شود.',
        en: 'Shipping cost is confirmed by the ARIA CARPET team after verifying destination and availability.',
        ar: 'تُحدّد تكلفة الشحن بعد تأكيد التوفر والوجهة من قِبل فريق آريا كاربت.',
      },
      totalUsd: subtotalUsd,
      status: 'pending_confirmation',
      isDemo: true,
      locale: input.locale,
      createdAt: now,
      updatedAt: now,
    };

    const existing = this.loadAll();
    this.saveAll([newOrder, ...existing]);
    return newOrder;
  },

  findByReference(referenceNumber: string): Order | null {
    const normalized = referenceNumber.trim().toUpperCase();
    if (!normalized) return null;
    return (
      this.loadAll().find((order) => order.referenceNumber.toUpperCase() === normalized) ?? null
    );
  },

  updateStatus(orderId: string, status: OrderStatus): Order[] {
    const now = new Date().toISOString();
    const updated = this.loadAll().map((order) =>
      order.id === orderId ? { ...order, status, updatedAt: now } : order
    );
    this.saveAll(updated);
    return updated;
  },
};
