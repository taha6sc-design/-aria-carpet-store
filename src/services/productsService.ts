import { DEMO_PRODUCTS } from '../data/demoCatalog';
import type { Locale } from '../i18n/types';
import type { Product, ProductQueryFilters } from '../types/commerce';

/**
 * Product catalog service layer.
 * Currently reads from temporary demonstration data (`DEMO_PRODUCTS`).
 * Replace method bodies with live Firestore/database queries during Phase 2 integration.
 */
export const productsService = {
  async list(filters: ProductQueryFilters = {}, locale: Locale = 'fa'): Promise<Product[]> {
    let items = [...DEMO_PRODUCTS];

    if (filters.categoryId && filters.categoryId !== 'all') {
      items = items.filter((product) => product.categoryId === filters.categoryId);
    }

    if (filters.dimensionCategory && filters.dimensionCategory !== 'all') {
      items = items.filter((product) => product.dimensionCategory === filters.dimensionCategory);
    }

    if (filters.materialCategory && filters.materialCategory !== 'all') {
      items = items.filter((product) => product.materialCategory === filters.materialCategory);
    }

    if (filters.priceRange && filters.priceRange !== 'all') {
      if (filters.priceRange === 'under_3000') {
        items = items.filter((product) => product.priceUsd < 3000);
      } else if (filters.priceRange === '3000_7000') {
        items = items.filter((product) => product.priceUsd >= 3000 && product.priceUsd <= 7000);
      } else if (filters.priceRange === 'over_7000') {
        items = items.filter((product) => product.priceUsd > 7000);
      }
    }

    if (filters.featuredOnly) {
      items = items.filter((product) => product.featured);
    }

    const term = filters.search?.trim().toLowerCase();
    if (term) {
      items = items.filter((product) => {
        const haystacks = [
          product.sku,
          product.slug,
          product.style,
          product.name.fa,
          product.name.en,
          product.name.ar,
          product.shortLabel.fa,
          product.shortLabel.en,
          product.shortLabel.ar,
          product.origin.fa,
          product.origin.en,
          product.origin.ar,
          product.material.fa,
          product.material.en,
          product.material.ar,
          product.color.fa,
          product.color.en,
          product.color.ar,
        ];
        return haystacks.some((text) => text.toLowerCase().includes(term));
      });
    }

    const sort = filters.sort ?? 'featured';
    items.sort((a, b) => {
      if (sort === 'price_asc') return a.priceUsd - b.priceUsd;
      if (sort === 'price_desc') return b.priceUsd - a.priceUsd;
      if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (sort === 'name_asc') return a.name[locale].localeCompare(b.name[locale], locale);
      // featured default
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });

    return items;
  },

  async getBySlug(slug: string): Promise<Product | null> {
    return DEMO_PRODUCTS.find((product) => product.slug === slug) ?? null;
  },

  async getById(id: string): Promise<Product | null> {
    return DEMO_PRODUCTS.find((product) => product.id === id) ?? null;
  },

  async getRelated(product: Product, max = 4): Promise<Product[]> {
    const sameCategory = DEMO_PRODUCTS.filter(
      (item) => item.id !== product.id && item.categoryId === product.categoryId
    );
    const others = DEMO_PRODUCTS.filter(
      (item) => item.id !== product.id && item.categoryId !== product.categoryId
    );
    return [...sameCategory, ...others].slice(0, max);
  },

  getAllSync(): Product[] {
    return [...DEMO_PRODUCTS];
  },

  getByIdSync(id: string): Product | undefined {
    return DEMO_PRODUCTS.find((product) => product.id === id);
  },
};
