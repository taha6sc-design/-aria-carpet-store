import type {
  HomepageBranchItem,
  HomepageCriteriaCard,
  HomepageHeroContent,
  LocalizedText,
  Product,
} from '../types/commerce';
import type { Locale } from '../i18n/types';

/**
 * Resolves localized text cleanly without silently substituting unrelated hardcoded copy.
 * Falls back across entered CMS languages only when the current locale field is left empty.
 */
export function resolveCmsText(text: LocalizedText | undefined, locale: Locale): string {
  if (!text) return '';
  const preferred = text[locale]?.trim();
  if (preferred) return preferred;
  return text.fa?.trim() || text.en?.trim() || text.ar?.trim() || '';
}

/**
 * Evaluates whether the Hero / Editorial Banner should be visible at `nowMs`.
 * - 'inactive' -> hidden
 * - 'active'   -> visible
 * - 'scheduled' -> visible only inside [publishAt, expireAt] window (missing bounds are open)
 */
export function isHeroBannerVisible(
  hero: Pick<HomepageHeroContent, 'status' | 'publishAt' | 'expireAt'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!hero) return false;
  if (hero.status === 'inactive') return false;
  if (hero.status === 'active') return true;

  const startMs = hero.publishAt ? Date.parse(hero.publishAt) : Number.NaN;
  const endMs = hero.expireAt ? Date.parse(hero.expireAt) : Number.NaN;

  if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  return true;
}

/**
 * Returns strictly the active catalog products matching `productIds`, in the exact manual order
 * configured by the admin. Zero automatic fallback to unrelated catalog items.
 */
export function selectCuratedFeaturedProducts(
  productIds: string[],
  catalogProducts: Product[]
): Product[] {
  if (!Array.isArray(productIds) || productIds.length === 0) return [];
  const byId = new Map<string, Product>();
  for (const product of catalogProducts) {
    if (product.isActive) {
      byId.set(product.id, product);
    }
  }
  const seen = new Set<string>();
  const result: Product[] = [];
  for (const rawId of productIds) {
    const id = typeof rawId === 'string' ? rawId.trim() : '';
    if (!id || seen.has(id)) continue;
    const match = byId.get(id);
    if (match) {
      seen.add(id);
      result.push(match);
    }
  }
  return result;
}

export function getVisibleBranches(items: HomepageBranchItem[]): HomepageBranchItem[] {
  return [...items]
    .filter((item) => item.enabled)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getVisibleCriteria(items: HomepageCriteriaCard[]): HomepageCriteriaCard[] {
  return [...items]
    .filter((item) => item.enabled)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Validates URL safety for CMS links & images:
 * Allows empty string, https://..., relative /path (not //), or #anchor.
 */
export function isSafeCmsUrl(url: string, allowHash = true): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (allowHash && /^#[A-Za-z0-9_-]+$/.test(trimmed)) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !/\s/.test(trimmed)) {
    return true;
  }
  return /^https:\/\/[^\s]+$/i.test(trimmed);
}
