import { doc, getDoc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import {
  deleteObject,
  ref as storageRef,
} from 'firebase/storage';
import { EMPTY_HOMEPAGE_CONTENT } from '../data/homepageSeed';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  retryOnTransientOffline,
  storage,
} from '../lib/firebase';
import type {
  HomepageBranchItem,
  HomepageContent,
  HomepageCriteriaCard,
  HomepageCriteriaIcon,
  HomepageCriteriaVariant,
  HomepageFrameTone,
  HomepageHeroStandard,
  HomepageHeroStatus,
  LocalizedText,
} from '../types/commerce';
import { isSafeCmsUrl } from '../utils/homepageVisibility';

const HOMEPAGE_DOC_PATH = 'settings/homepageContent';

export type HomepageMediaSection = 'hero' | 'branches' | 'criteria';

export const MAX_HOMEPAGE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_HERO_STANDARDS = 6;
export const MAX_FEATURED_PRODUCTS = 24;
export const MAX_BRANCH_ITEMS = 20;
export const MAX_BRANCH_PLANNED_FIELDS = 10;
export const MAX_CRITERIA_ITEMS = 12;
export const MAX_CRITERIA_DETAILS = 10;

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const VALID_HERO_STATUSES: HomepageHeroStatus[] = ['active', 'scheduled', 'inactive'];
const VALID_TONES: HomepageFrameTone[] = [
  'obsidian',
  'charcoal',
  'travertine',
  'linen',
  'sand',
  'umber',
];
const VALID_ICONS: HomepageCriteriaIcon[] = [
  'shield',
  'layers',
  'sparkles',
  'compass',
  'award',
  'gem',
  'package',
  'globe',
];
const VALID_VARIANTS: HomepageCriteriaVariant[] = ['default', 'spotlight', 'bordered'];

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return '';
}

function mapLocalized(raw: unknown, maxLen = 2000): LocalizedText {
  const obj = (raw ?? {}) as Partial<LocalizedText>;
  return {
    fa: typeof obj.fa === 'string' ? obj.fa.slice(0, maxLen) : '',
    en: typeof obj.en === 'string' ? obj.en.slice(0, maxLen) : '',
    ar: typeof obj.ar === 'string' ? obj.ar.slice(0, maxLen) : '',
  };
}

function sanitizeLocalized(raw: LocalizedText, maxLen: number): LocalizedText {
  return {
    fa: (raw.fa ?? '').trim().slice(0, maxLen),
    en: (raw.en ?? '').trim().slice(0, maxLen),
    ar: (raw.ar ?? '').trim().slice(0, maxLen),
  };
}

function sanitizeId(raw: string, prefix: string, idx: number): string {
  const cleaned = (raw ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
  if (cleaned.length >= 2) return cleaned;
  return `${prefix}-${idx + 1}-${Date.now().toString(36)}`;
}

function mapTone(val: unknown): HomepageFrameTone {
  return VALID_TONES.includes(val as HomepageFrameTone)
    ? (val as HomepageFrameTone)
    : 'travertine';
}

function mapIcon(val: unknown): HomepageCriteriaIcon {
  return VALID_ICONS.includes(val as HomepageCriteriaIcon)
    ? (val as HomepageCriteriaIcon)
    : 'shield';
}

function mapVariant(val: unknown): HomepageCriteriaVariant {
  return VALID_VARIANTS.includes(val as HomepageCriteriaVariant)
    ? (val as HomepageCriteriaVariant)
    : 'default';
}

function mapHeroStatus(val: unknown): HomepageHeroStatus {
  return VALID_HERO_STATUSES.includes(val as HomepageHeroStatus)
    ? (val as HomepageHeroStatus)
    : 'active';
}

function mapHomepageDoc(data: Record<string, unknown>): HomepageContent {
  const rawHero = (data.hero ?? {}) as Record<string, unknown>;
  const rawStandards = Array.isArray(rawHero.standards) ? rawHero.standards : [];
  const standards: HomepageHeroStandard[] = rawStandards
    .slice(0, MAX_HERO_STANDARDS)
    .map((entry, idx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      return {
        id: typeof obj.id === 'string' && obj.id ? obj.id : `std-${idx + 1}`,
        title: mapLocalized(obj.title, 140),
        description: mapLocalized(obj.description, 400),
      };
    });

  const rawFeatured = (data.featured ?? {}) as Record<string, unknown>;
  const rawProductIds = Array.isArray(rawFeatured.productIds) ? rawFeatured.productIds : [];
  const productIds = rawProductIds
    .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    .map((id) => id.trim().slice(0, 128))
    .slice(0, MAX_FEATURED_PRODUCTS);

  const rawBranches = (data.branches ?? {}) as Record<string, unknown>;
  const rawBranchItems = Array.isArray(rawBranches.items) ? rawBranches.items : [];
  const branchItems: HomepageBranchItem[] = rawBranchItems
    .slice(0, MAX_BRANCH_ITEMS)
    .map((entry, idx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      const rawFields = Array.isArray(obj.plannedFields) ? obj.plannedFields : [];
      return {
        id: typeof obj.id === 'string' && obj.id ? obj.id : `branch-${idx + 1}`,
        title: mapLocalized(obj.title, 160),
        tag: mapLocalized(obj.tag, 80),
        categoryKey:
          typeof obj.categoryKey === 'string' && obj.categoryKey.trim()
            ? obj.categoryKey.trim().slice(0, 48)
            : 'general',
        description: mapLocalized(obj.description, 600),
        imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl.slice(0, 1000) : '',
        imageStoragePath:
          typeof obj.imageStoragePath === 'string' ? obj.imageStoragePath.slice(0, 300) : '',
        imageAlt: mapLocalized(obj.imageAlt, 220),
        tone: mapTone(obj.tone),
        ctaLabel: mapLocalized(obj.ctaLabel, 80),
        targetUrl: typeof obj.targetUrl === 'string' ? obj.targetUrl.slice(0, 400) : '',
        plannedFields: rawFields
          .slice(0, MAX_BRANCH_PLANNED_FIELDS)
          .map((f) => mapLocalized(f, 200)),
        sortOrder: typeof obj.sortOrder === 'number' ? obj.sortOrder : idx,
        enabled: obj.enabled !== false,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const rawCriteria = (data.criteria ?? {}) as Record<string, unknown>;
  const rawCriteriaItems = Array.isArray(rawCriteria.items) ? rawCriteria.items : [];
  const criteriaItems: HomepageCriteriaCard[] = rawCriteriaItems
    .slice(0, MAX_CRITERIA_ITEMS)
    .map((entry, idx) => {
      const obj = (entry ?? {}) as Record<string, unknown>;
      const rawDetails = Array.isArray(obj.details) ? obj.details : [];
      return {
        id: typeof obj.id === 'string' && obj.id ? obj.id : `criteria-${idx + 1}`,
        title: mapLocalized(obj.title, 160),
        summary: mapLocalized(obj.summary, 800),
        body: mapLocalized(obj.body, 1500),
        details: rawDetails
          .slice(0, MAX_CRITERIA_DETAILS)
          .map((d) => mapLocalized(d, 260)),
        imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl.slice(0, 1000) : '',
        imageStoragePath:
          typeof obj.imageStoragePath === 'string' ? obj.imageStoragePath.slice(0, 300) : '',
        imageAlt: mapLocalized(obj.imageAlt, 220),
        icon: mapIcon(obj.icon),
        tone: mapTone(obj.tone),
        variant: mapVariant(obj.variant),
        sortOrder: typeof obj.sortOrder === 'number' ? obj.sortOrder : idx,
        enabled: obj.enabled !== false,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    hero: {
      kicker: mapLocalized(rawHero.kicker, 140),
      heading: mapLocalized(rawHero.heading, 240),
      body: mapLocalized(rawHero.body, 1200),
      imageUrl: typeof rawHero.imageUrl === 'string' ? rawHero.imageUrl.slice(0, 1000) : '',
      imageStoragePath:
        typeof rawHero.imageStoragePath === 'string' ? rawHero.imageStoragePath.slice(0, 300) : '',
      imageAlt: mapLocalized(rawHero.imageAlt, 220),
      videoUrl: typeof rawHero.videoUrl === 'string' ? rawHero.videoUrl.slice(0, 1000) : '',
      caption: mapLocalized(rawHero.caption, 200),
      ctaLabel: mapLocalized(rawHero.ctaLabel, 80),
      ctaUrl: typeof rawHero.ctaUrl === 'string' ? rawHero.ctaUrl.slice(0, 400) : '',
      secondaryCtaLabel: mapLocalized(rawHero.secondaryCtaLabel, 80),
      secondaryCtaUrl:
        typeof rawHero.secondaryCtaUrl === 'string' ? rawHero.secondaryCtaUrl.slice(0, 400) : '',
      status: mapHeroStatus(rawHero.status),
      publishAt: typeof rawHero.publishAt === 'string' ? rawHero.publishAt.slice(0, 40) : '',
      expireAt: typeof rawHero.expireAt === 'string' ? rawHero.expireAt.slice(0, 40) : '',
      standards,
    },
    featured: {
      enabled: rawFeatured.enabled !== false,
      kicker: mapLocalized(rawFeatured.kicker, 140),
      title: mapLocalized(rawFeatured.title, 200),
      subtitle: mapLocalized(rawFeatured.subtitle, 600),
      ctaLabel: mapLocalized(rawFeatured.ctaLabel, 80),
      emptyMessage: mapLocalized(rawFeatured.emptyMessage, 400),
      productIds,
    },
    branches: {
      enabled: rawBranches.enabled !== false,
      kicker: mapLocalized(rawBranches.kicker, 140),
      title: mapLocalized(rawBranches.title, 200),
      subtitle: mapLocalized(rawBranches.subtitle, 600),
      allFilterLabel: mapLocalized(rawBranches.allFilterLabel, 80),
      emptyMessage: mapLocalized(rawBranches.emptyMessage, 400),
      drawerStatusLabel: mapLocalized(rawBranches.drawerStatusLabel, 100),
      drawerSpecsHeading: mapLocalized(rawBranches.drawerSpecsHeading, 160),
      drawerNote: mapLocalized(rawBranches.drawerNote, 400),
      items: branchItems,
    },
    criteria: {
      enabled: rawCriteria.enabled !== false,
      kicker: mapLocalized(rawCriteria.kicker, 140),
      heading: mapLocalized(rawCriteria.heading, 220),
      intro: mapLocalized(rawCriteria.intro, 800),
      items: criteriaItems,
    },
    updatedAt: toIso(data.updatedAt),
  };
}

export function validateHomepageImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'INVALID_IMAGE_TYPE';
  }
  if (file.size <= 0 || file.size > MAX_HOMEPAGE_IMAGE_BYTES) {
    return 'INVALID_IMAGE_SIZE';
  }
  return null;
}

export async function uploadHomepageImage(
  section: HomepageMediaSection,
  file: File
): Promise<{ url: string; storagePath: string }> {
  const err = validateHomepageImageFile(file);
  if (err) throw new Error(err);

  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error('AUTH_REQUIRED');

  const response = await fetch('/api/admin/homepage-images/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': file.type,
      'X-Homepage-Section': section,
    },
    body: file,
    signal: AbortSignal.timeout(45_000),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    url?: string;
    storagePath?: string;
    error?: string;
  };
  if (!response.ok || !payload.url || !payload.storagePath) {
    throw new Error(payload.error ?? 'CLOUDINARY_UPLOAD_FAILED');
  }
  return { url: payload.url, storagePath: payload.storagePath };
}

export async function deleteHomepageImage(storagePath: string): Promise<void> {
  if (!storagePath || !storagePath.startsWith('homepage/')) return;
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch {
    // Ignore missing object errors so Firestore updates are never blocked
  }
}

export interface HomepageValidationError {
  code: string;
  section: 'hero' | 'featured' | 'branches' | 'criteria';
  detail: string;
}

export function validateHomepageContent(
  input: Omit<HomepageContent, 'updatedAt'>
): HomepageValidationError[] {
  const errors: HomepageValidationError[] = [];

  if (!isSafeCmsUrl(input.hero.imageUrl, false)) {
    errors.push({ code: 'INVALID_HERO_IMAGE_URL', section: 'hero', detail: 'Invalid hero image URL.' });
  }
  if (!isSafeCmsUrl(input.hero.videoUrl, false)) {
    errors.push({ code: 'INVALID_HERO_VIDEO_URL', section: 'hero', detail: 'Invalid hero video URL.' });
  }
  if (!isSafeCmsUrl(input.hero.ctaUrl, true)) {
    errors.push({ code: 'INVALID_HERO_CTA_URL', section: 'hero', detail: 'Invalid primary CTA URL.' });
  }
  if (!isSafeCmsUrl(input.hero.secondaryCtaUrl, true)) {
    errors.push({ code: 'INVALID_HERO_SECONDARY_CTA_URL', section: 'hero', detail: 'Invalid secondary CTA URL.' });
  }
  if (input.hero.status === 'scheduled' && input.hero.publishAt && input.hero.expireAt) {
    const start = Date.parse(input.hero.publishAt);
    const end = Date.parse(input.hero.expireAt);
    if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) {
      errors.push({
        code: 'INVALID_HERO_SCHEDULE',
        section: 'hero',
        detail: 'Expire date must be after publish date.',
      });
    }
  }

  for (const branch of input.branches.items) {
    if (!isSafeCmsUrl(branch.imageUrl, false)) {
      errors.push({
        code: 'INVALID_BRANCH_IMAGE_URL',
        section: 'branches',
        detail: branch.id,
      });
    }
    if (!isSafeCmsUrl(branch.targetUrl, true)) {
      errors.push({
        code: 'INVALID_BRANCH_LINK_URL',
        section: 'branches',
        detail: branch.id,
      });
    }
    if (!branch.title.fa.trim() && !branch.title.en.trim() && !branch.title.ar.trim()) {
      errors.push({
        code: 'EMPTY_BRANCH_TITLE',
        section: 'branches',
        detail: branch.id,
      });
    }
  }

  for (const card of input.criteria.items) {
    if (!isSafeCmsUrl(card.imageUrl, false)) {
      errors.push({
        code: 'INVALID_CRITERIA_IMAGE_URL',
        section: 'criteria',
        detail: card.id,
      });
    }
    if (!card.title.fa.trim() && !card.title.en.trim() && !card.title.ar.trim()) {
      errors.push({
        code: 'EMPTY_CRITERIA_TITLE',
        section: 'criteria',
        detail: card.id,
      });
    }
  }

  return errors;
}

export interface HomepageLoadResult {
  content: HomepageContent | null;
  exists: boolean;
}

export function normalizeHomepagePayload(
  input: Omit<HomepageContent, 'updatedAt'>
): Omit<HomepageContent, 'updatedAt'> {
  return {
    hero: {
      kicker: sanitizeLocalized(input.hero.kicker, 140),
      heading: sanitizeLocalized(input.hero.heading, 240),
      body: sanitizeLocalized(input.hero.body, 1200),
      imageUrl: input.hero.imageUrl.trim().slice(0, 1000),
      imageStoragePath: input.hero.imageStoragePath.trim().slice(0, 300),
      imageAlt: sanitizeLocalized(input.hero.imageAlt, 220),
      videoUrl: input.hero.videoUrl.trim().slice(0, 1000),
      caption: sanitizeLocalized(input.hero.caption, 200),
      ctaLabel: sanitizeLocalized(input.hero.ctaLabel, 80),
      ctaUrl: input.hero.ctaUrl.trim().slice(0, 400),
      secondaryCtaLabel: sanitizeLocalized(input.hero.secondaryCtaLabel, 80),
      secondaryCtaUrl: input.hero.secondaryCtaUrl.trim().slice(0, 400),
      status: mapHeroStatus(input.hero.status),
      publishAt: input.hero.publishAt.trim().slice(0, 40),
      expireAt: input.hero.expireAt.trim().slice(0, 40),
      standards: input.hero.standards.slice(0, MAX_HERO_STANDARDS).map((s, idx) => ({
        id: sanitizeId(s.id, 'std', idx),
        title: sanitizeLocalized(s.title, 140),
        description: sanitizeLocalized(s.description, 400),
      })),
    },
    featured: {
      enabled: Boolean(input.featured.enabled),
      kicker: sanitizeLocalized(input.featured.kicker, 140),
      title: sanitizeLocalized(input.featured.title, 200),
      subtitle: sanitizeLocalized(input.featured.subtitle, 600),
      ctaLabel: sanitizeLocalized(input.featured.ctaLabel, 80),
      emptyMessage: sanitizeLocalized(input.featured.emptyMessage, 400),
      productIds: Array.from(
        new Set(
          input.featured.productIds
            .map((id) => id.trim().slice(0, 128))
            .filter((id) => id.length > 0)
        )
      ).slice(0, MAX_FEATURED_PRODUCTS),
    },
    branches: {
      enabled: Boolean(input.branches.enabled),
      kicker: sanitizeLocalized(input.branches.kicker, 140),
      title: sanitizeLocalized(input.branches.title, 200),
      subtitle: sanitizeLocalized(input.branches.subtitle, 600),
      allFilterLabel: sanitizeLocalized(input.branches.allFilterLabel, 80),
      emptyMessage: sanitizeLocalized(input.branches.emptyMessage, 400),
      drawerStatusLabel: sanitizeLocalized(input.branches.drawerStatusLabel, 100),
      drawerSpecsHeading: sanitizeLocalized(input.branches.drawerSpecsHeading, 160),
      drawerNote: sanitizeLocalized(input.branches.drawerNote, 400),
      items: input.branches.items.slice(0, MAX_BRANCH_ITEMS).map((item, idx) => ({
        id: sanitizeId(item.id, 'branch', idx),
        title: sanitizeLocalized(item.title, 160),
        tag: sanitizeLocalized(item.tag, 80),
        categoryKey:
          item.categoryKey
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '')
            .slice(0, 48) || 'general',
        description: sanitizeLocalized(item.description, 600),
        imageUrl: item.imageUrl.trim().slice(0, 1000),
        imageStoragePath: item.imageStoragePath.trim().slice(0, 300),
        imageAlt: sanitizeLocalized(item.imageAlt, 220),
        tone: mapTone(item.tone),
        ctaLabel: sanitizeLocalized(item.ctaLabel, 80),
        targetUrl: item.targetUrl.trim().slice(0, 400),
        plannedFields: item.plannedFields
          .slice(0, MAX_BRANCH_PLANNED_FIELDS)
          .map((f) => sanitizeLocalized(f, 200))
          .filter((f) => f.fa || f.en || f.ar),
        sortOrder: idx,
        enabled: Boolean(item.enabled),
      })),
    },
    criteria: {
      enabled: Boolean(input.criteria.enabled),
      kicker: sanitizeLocalized(input.criteria.kicker, 140),
      heading: sanitizeLocalized(input.criteria.heading, 220),
      intro: sanitizeLocalized(input.criteria.intro, 800),
      items: input.criteria.items.slice(0, MAX_CRITERIA_ITEMS).map((item, idx) => ({
        id: sanitizeId(item.id, 'criteria', idx),
        title: sanitizeLocalized(item.title, 160),
        summary: sanitizeLocalized(item.summary, 800),
        body: sanitizeLocalized(item.body, 1500),
        details: item.details
          .slice(0, MAX_CRITERIA_DETAILS)
          .map((d) => sanitizeLocalized(d, 260))
          .filter((d) => d.fa || d.en || d.ar),
        imageUrl: item.imageUrl.trim().slice(0, 1000),
        imageStoragePath: item.imageStoragePath.trim().slice(0, 300),
        imageAlt: sanitizeLocalized(item.imageAlt, 220),
        icon: mapIcon(item.icon),
        tone: mapTone(item.tone),
        variant: mapVariant(item.variant),
        sortOrder: idx,
        enabled: Boolean(item.enabled),
      })),
    },
  };
}

export const homepageContentService = {
  /**
   * Loads `settings/homepageContent` cleanly.
   * - Never swallows Firestore errors (throws via handleFirestoreError).
   * - Returns `{ content: null, exists: false }` when unconfigured (no fake fallback override).
   */
  async getWithMeta(): Promise<HomepageLoadResult> {
    try {
      const snap = await retryOnTransientOffline(() =>
        getDoc(doc(db, 'settings', 'homepageContent'))
      );
      if (!snap.exists()) {
        return { content: null, exists: false };
      }
      return {
        exists: true,
        content: mapHomepageDoc(snap.data() as Record<string, unknown>),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, HOMEPAGE_DOC_PATH);
    }
  },

  async save(input: Omit<HomepageContent, 'updatedAt'>): Promise<HomepageContent> {
    const normalized = normalizeHomepagePayload(input);
    const payload = {
      ...normalized,
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'settings', 'homepageContent'), payload);
      return {
        ...normalized,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, HOMEPAGE_DOC_PATH);
    }
  },

  createEmpty(): Omit<HomepageContent, 'updatedAt'> {
    return structuredClone(EMPTY_HOMEPAGE_CONTENT);
  },
};
