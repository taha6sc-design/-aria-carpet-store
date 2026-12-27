import type { CartItem } from '../types/commerce';
import { productsService } from './productsService';

const CART_STORAGE_KEY = 'aria-carpet-cart-v1';

/**
 * Shopping cart persistence & stock-validation service.
 * Persists locally in localStorage for guests and is ready to sync with a database cart table.
 */
export const cartService = {
  load(): CartItem[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (entry): entry is CartItem =>
          entry &&
          typeof entry.productId === 'string' &&
          typeof entry.quantity === 'number' &&
          entry.quantity >= 1 &&
          Boolean(productsService.getByIdSync(entry.productId))
      );
    } catch {
      return [];
    }
  },

  save(items: CartItem[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  },

  clear(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore
    }
  },

  validateStock(items: CartItem[]): { valid: boolean; invalidProductIds: string[] } {
    const invalidProductIds: string[] = [];
    for (const item of items) {
      const product = productsService.getByIdSync(item.productId);
      if (
        !product ||
        product.availability === 'out_of_stock' ||
        item.quantity < 1 ||
        item.quantity > product.stockQuantity
      ) {
        invalidProductIds.push(item.productId);
      }
    }
    return { valid: invalidProductIds.length === 0, invalidProductIds };
  },
};
