import type { CartItem, Product } from '../types/commerce';

const CART_STORAGE_KEY = 'aria-carpet-cart-v1';

/**
 * Shopping cart persistence & stock-validation service.
 * Persists locally in localStorage for guests and is hydrated/validated against live Firestore products.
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
          Boolean(entry) &&
          typeof entry.productId === 'string' &&
          entry.productId.trim().length > 0 &&
          typeof entry.quantity === 'number' &&
          Number.isFinite(entry.quantity) &&
          entry.quantity >= 1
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

  validateStock(
    items: CartItem[],
    catalogProducts: Product[]
  ): { valid: boolean; invalidProductIds: string[] } {
    const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
    const invalidProductIds: string[] = [];
    for (const item of items) {
      const product = productMap.get(item.productId);
      if (
        !product ||
        !product.isActive ||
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
