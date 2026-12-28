import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { Locale } from '../i18n/types';
import { db } from '../lib/firebase';
import type { CartItem, Order, OrderItem, OrderStatus } from '../types/commerce';
import { productsService } from './productsService';

export interface SubmitOrderInput {
  customerId: string;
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
  for (let i = 0; i < bytes.length; i += 1) suffix += alphabet[bytes[i] % alphabet.length];
  return `ARIA-${y}${m}${d}-${suffix}`;
}

/**
 * Orders are persisted in Firestore and scoped to the authenticated customer.
 * Prices and inventory are still demonstration data; these records are order
 * requests, not paid orders or a source of truth for inventory/accounting.
 */
export const ordersService = {
  async listForUser(uid: string, isAdmin = false): Promise<Order[]> {
    const ordersRef = collection(db, 'orders');
    const q = isAdmin
      ? query(ordersRef, orderBy('createdAt', 'desc'))
      : query(ordersRef, where('customerId', '==', uid), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((entry) => entry.data() as Order);
  },

  async createOrderRequest(input: SubmitOrderInput): Promise<Order> {
    if (!input.customerId) throw new Error('AUTH_REQUIRED');
    if (input.cartItems.length === 0) throw new Error('EMPTY_CART');

    const orderId = crypto.randomUUID();
    const now = new Date().toISOString();
    const orderItems: OrderItem[] = input.cartItems.map((cartItem, idx) => {
      if (!Number.isInteger(cartItem.quantity) || cartItem.quantity < 1) {
        throw new Error('INVALID_QUANTITY');
      }
      const product = productsService.getByIdSync(cartItem.productId);
      if (!product) throw new Error('PRODUCT_NOT_FOUND');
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
    const order: Order = {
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

    await setDoc(doc(db, 'orders', orderId), order);
    return order;
  },

  async updateStatus(orderId: string, status: OrderStatus): Promise<void> {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  },
};
