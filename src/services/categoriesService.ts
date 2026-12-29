import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, retryOnTransientOffline } from '../lib/firebase';
import type { Category, LocalizedText } from '../types/commerce';
import { slugifyValue } from '../utils/format';

const CATEGORIES_COLLECTION = 'categories';

export interface DefaultCategorySeed {
  id: string;
  slug: string;
  parentId: string;
  sortOrder: number;
  name: LocalizedText;
  description: LocalizedText;
}

/**
 * Exact ARIA CARPET taxonomy requested by the store owner.
 * Initialized idempotently only via explicit admin action in the Category Manager.
 */
export const DEFAULT_CARPET_CATEGORIES: DefaultCategorySeed[] = [
  {
    id: 'cat-handwoven',
    slug: 'handwoven',
    parentId: '',
    sortOrder: 10,
    name: { fa: 'فرش‌های دستباف', en: 'Handwoven Carpets', ar: 'السجاد اليدوي' },
    description: {
      fa: 'فرش‌های اصیل دستباف ایرانی با بافت هنری و ماندگاری بالا.',
      en: 'Authentic Persian handwoven carpets crafted for lasting presence.',
      ar: 'سجاد فارسي يدوي أصيل بحياكة فنية ومتانة عالية.',
    },
  },
  {
    id: 'cat-handwoven-classic',
    slug: 'handwoven-carpet',
    parentId: 'cat-handwoven',
    sortOrder: 11,
    name: { fa: 'فرش دستباف', en: 'Handwoven Carpet', ar: 'سجاد يدوي' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-machine-made',
    slug: 'machine-made',
    parentId: '',
    sortOrder: 20,
    name: { fa: 'فرش‌های ماشینی', en: 'Machine-Made Carpets', ar: 'السجاد الآلي' },
    description: {
      fa: 'مجموعه فرش‌های ماشینی با شانه‌ها و تراکم‌های متنوع.',
      en: 'Precision machine-made carpets across reed counts from 700 to 1700.',
      ar: 'سجاد آلي دقيق بمختلف الكثافات والأمشاط من ٧٠٠ إلى ١٧٠٠.',
    },
  },
  {
    id: 'cat-machine-700',
    slug: '700-reed',
    parentId: 'cat-machine-made',
    sortOrder: 21,
    name: { fa: '۷۰۰ شانه', en: '700 Reed', ar: '٧٠٠ مشط' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-machine-1000',
    slug: '1000-reed',
    parentId: 'cat-machine-made',
    sortOrder: 22,
    name: { fa: '۱۰۰۰ شانه', en: '1000 Reed', ar: '١٠٠٠ مشط' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-machine-1200',
    slug: '1200-reed',
    parentId: 'cat-machine-made',
    sortOrder: 23,
    name: { fa: '۱۲۰۰ شانه', en: '1200 Reed', ar: '١٢٠٠ مشط' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-machine-1500',
    slug: '1500-reed',
    parentId: 'cat-machine-made',
    sortOrder: 24,
    name: { fa: '۱۵۰۰ شانه', en: '1500 Reed', ar: '١٥٠٠ مشط' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-machine-1700',
    slug: '1700-reed',
    parentId: 'cat-machine-made',
    sortOrder: 25,
    name: { fa: '۱۷۰۰ شانه', en: '1700 Reed', ar: '١٧٠٠ مشط' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-vintage',
    slug: 'vintage',
    parentId: '',
    sortOrder: 30,
    name: { fa: 'فرش‌های وینتیج', en: 'Vintage Carpets', ar: 'سجاد فينتاج' },
    description: {
      fa: 'فرش‌های کهنه‌نما و وینتیج مناسب دکوراسیون معاصر.',
      en: 'Curated vintage and distressed carpets for contemporary interiors.',
      ar: 'سجاد فينتاج بتصاميم معتّقة تناسب الديكورات المعاصرة.',
    },
  },
  {
    id: 'cat-vintage-classic',
    slug: 'vintage-carpet',
    parentId: 'cat-vintage',
    sortOrder: 31,
    name: { fa: 'وینتیج', en: 'Vintage', ar: 'فينتاج' },
    description: { fa: '', en: '', ar: '' },
  },
  {
    id: 'cat-fantasy',
    slug: 'fantasy',
    parentId: '',
    sortOrder: 40,
    name: { fa: 'فرش‌های فانتزی', en: 'Fantasy Carpets', ar: 'سجاد فانتازي' },
    description: {
      fa: 'طرح‌های مدرن و فانتزی برای فضاهای خاص و مینیمال.',
      en: 'Modern and sculptural fantasy rugs for expressive living spaces.',
      ar: 'تصاميم عصرية وفانتازية للمساحات المميزة والحديثة.',
    },
  },
  {
    id: 'cat-fantasy-classic',
    slug: 'fantasy-carpet',
    parentId: 'cat-fantasy',
    sortOrder: 41,
    name: { fa: 'فانتزی', en: 'Fantasy', ar: 'فانتازي' },
    description: { fa: '', en: '', ar: '' },
  },
];

export interface CategoryInput {
  name: LocalizedText;
  description?: LocalizedText;
  slug?: string;
  parentId?: string;
  sortOrder?: number;
  isActive?: boolean;
  imageUrl?: string;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapCategoryDoc(id: string, data: Record<string, unknown>): Category {
  const rawName = (data.name ?? {}) as Partial<LocalizedText>;
  const rawDesc = (data.description ?? {}) as Partial<LocalizedText>;
  return {
    id,
    slug: typeof data.slug === 'string' ? data.slug : id,
    parentId: typeof data.parentId === 'string' ? data.parentId : '',
    name: {
      fa: typeof rawName.fa === 'string' ? rawName.fa : '',
      en: typeof rawName.en === 'string' ? rawName.en : '',
      ar: typeof rawName.ar === 'string' ? rawName.ar : '',
    },
    description: {
      fa: typeof rawDesc.fa === 'string' ? rawDesc.fa : '',
      en: typeof rawDesc.en === 'string' ? rawDesc.en : '',
      ar: typeof rawDesc.ar === 'string' ? rawDesc.ar : '',
    },
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
    isActive: data.isActive !== false,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function buildCategoryDocId(): string {
  const base =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `cat-${base}`;
}

export const categoriesService = {
  /** Public storefront query: active categories only (matches Firestore list rule). */
  async listActive(): Promise<Category[]> {
    try {
      const q = query(
        collection(db, CATEGORIES_COLLECTION),
        where('isActive', '==', true)
      );
      const snap = await retryOnTransientOffline(() => getDocs(q));
      return snap.docs
        .map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.fa.localeCompare(b.name.fa, 'fa'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, CATEGORIES_COLLECTION);
    }
  },

  /** Admin query: fetches both active and inactive categories. */
  async listAllForAdmin(): Promise<Category[]> {
    try {
      const snap = await getDocs(collection(db, CATEGORIES_COLLECTION));
      return snap.docs
        .map((d) => mapCategoryDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.fa.localeCompare(b.name.fa, 'fa'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, CATEGORIES_COLLECTION);
    }
  },

  /** Explicit idempotent admin action to seed the exact 4 main + 8 subcategories. */
  async initializeDefaultCategories(existingCategories: Category[]): Promise<number> {
    const existingIds = new Set(existingCategories.map((c) => c.id));
    let createdCount = 0;

    // Seed parents first so Firestore exists(parentId) rule succeeds
    const ordered = [...DEFAULT_CARPET_CATEGORIES].sort(
      (a, b) => (a.parentId === '' ? 0 : 1) - (b.parentId === '' ? 0 : 1) || a.sortOrder - b.sortOrder
    );

    for (const seed of ordered) {
      if (existingIds.has(seed.id)) continue;
      try {
        await setDoc(doc(db, CATEGORIES_COLLECTION, seed.id), {
          slug: seed.slug,
          parentId: seed.parentId,
          name: seed.name,
          description: seed.description,
          sortOrder: seed.sortOrder,
          isActive: true,
          imageUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdCount += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `${CATEGORIES_COLLECTION}/${seed.id}`);
      }
    }

    return createdCount;
  },

  async create(input: CategoryInput, existingCategories: Category[]): Promise<Category> {
    const faName = input.name.fa.trim();
    if (!faName) {
      throw new Error('CATEGORY_NAME_REQUIRED');
    }

    const parentId = (input.parentId ?? '').trim();
    const candidateSlug = slugifyValue(input.slug?.trim() || input.name.en.trim() || faName, 'cat');
    const duplicate = existingCategories.find(
      (c) => c.slug.toLowerCase() === candidateSlug.toLowerCase()
    );
    if (duplicate) {
      throw new Error('CATEGORY_SLUG_EXISTS');
    }

    const id = buildCategoryDocId();
    const payload = {
      slug: candidateSlug,
      parentId,
      name: {
        fa: faName.slice(0, 120),
        en: (input.name.en ?? '').trim().slice(0, 120),
        ar: (input.name.ar ?? '').trim().slice(0, 120),
      },
      description: {
        fa: (input.description?.fa ?? '').trim().slice(0, 500),
        en: (input.description?.en ?? '').trim().slice(0, 500),
        ar: (input.description?.ar ?? '').trim().slice(0, 500),
      },
      sortOrder: Math.max(0, Math.min(10000, Math.round(input.sortOrder ?? (existingCategories.length + 1) * 10))),
      isActive: input.isActive !== false,
      imageUrl: (input.imageUrl ?? '').trim().slice(0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, CATEGORIES_COLLECTION, id), payload);
      const now = new Date().toISOString();
      return {
        id,
        ...payload,
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${CATEGORIES_COLLECTION}/${id}`);
    }
  },

  async update(
    categoryId: string,
    patch: Partial<CategoryInput>,
    current: Category,
    allCategories: Category[]
  ): Promise<Category> {
    const nextFa = (patch.name?.fa ?? current.name.fa).trim();
    if (!nextFa) {
      throw new Error('CATEGORY_NAME_REQUIRED');
    }

    const nextSlug = patch.slug
      ? slugifyValue(patch.slug, 'cat')
      : current.slug;
    const duplicate = allCategories.find(
      (c) => c.id !== categoryId && c.slug.toLowerCase() === nextSlug.toLowerCase()
    );
    if (duplicate) {
      throw new Error('CATEGORY_SLUG_EXISTS');
    }

    const nextParentId = patch.parentId !== undefined ? patch.parentId.trim() : current.parentId;
    if (nextParentId === categoryId) {
      throw new Error('CATEGORY_SELF_PARENT');
    }

    const updatedFields = {
      slug: nextSlug,
      parentId: nextParentId,
      name: {
        fa: nextFa.slice(0, 120),
        en: (patch.name?.en ?? current.name.en).trim().slice(0, 120),
        ar: (patch.name?.ar ?? current.name.ar).trim().slice(0, 120),
      },
      description: {
        fa: (patch.description?.fa ?? current.description.fa).trim().slice(0, 500),
        en: (patch.description?.en ?? current.description.en).trim().slice(0, 500),
        ar: (patch.description?.ar ?? current.description.ar).trim().slice(0, 500),
      },
      sortOrder: Math.max(0, Math.min(10000, Math.round(patch.sortOrder ?? current.sortOrder))),
      isActive: patch.isActive !== undefined ? patch.isActive : current.isActive,
      imageUrl: (patch.imageUrl ?? current.imageUrl).trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(doc(db, CATEGORIES_COLLECTION, categoryId), updatedFields);
      return {
        ...current,
        ...updatedFields,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${CATEGORIES_COLLECTION}/${categoryId}`);
    }
  },

  async remove(categoryId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, CATEGORIES_COLLECTION, categoryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${CATEGORIES_COLLECTION}/${categoryId}`);
    }
  },
};
