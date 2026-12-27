import { DEMO_CATEGORIES } from '../data/demoCatalog';
import type { Category } from '../types/commerce';

/**
 * Categories service layer (demo data).
 * Ready to swap with Firestore `categories` collection during database integration.
 */
export const categoriesService = {
  async list(): Promise<Category[]> {
    return [...DEMO_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  getAllSync(): Category[] {
    return [...DEMO_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  getByIdSync(id: string): Category | undefined {
    return DEMO_CATEGORIES.find((cat) => cat.id === id);
  },

  getBySlugSync(slug: string): Category | undefined {
    return DEMO_CATEGORIES.find((cat) => cat.slug === slug);
  },
};
