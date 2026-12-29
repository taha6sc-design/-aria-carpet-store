import type { WishlistItem } from '../types/commerce';

const WISHLIST_STORAGE_KEY = 'aria-carpet-wishlist-v1';

/**
 * Wishlist persistence layer (hydrated against live Firestore catalog inside StoreContext).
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
        (item): item is WishlistItem => Boolean(item && typeof item.productId === 'string')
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
