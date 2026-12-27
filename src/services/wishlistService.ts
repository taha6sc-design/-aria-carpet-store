import type { WishlistItem } from '../types/commerce';
import { productsService } from './productsService';

const WISHLIST_STORAGE_KEY = 'aria-carpet-wishlist-v1';

/**
 * Wishlist service layer.
 * Persists favorite product IDs locally for guests, structured for future account sync (`wishlist_items`).
 */
export const wishlistService = {
  load(): WishlistItem[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is WishlistItem =>
          item &&
          typeof item.productId === 'string' &&
          Boolean(productsService.getByIdSync(item.productId))
      );
    } catch {
      return [];
    }
  },

  save(items: WishlistItem[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  },
};
