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
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  retryOnTransientOffline,
} from '../lib/firebase';
import { normalizeImageMime } from '../utils/imageCompression';
import type { Locale } from '../i18n/types';
import type {
  AvailabilityStatus,
  DimensionCategory,
  LocalizedText,
  MaterialCategory,
  Product,
  ProductBadge,
  ProductImage,
  ProductQueryFilters,
} from '../types/commerce';
import { getProductPriceForLocale, slugifyValue } from '../utils/format';
import { getStrictLocalizedText } from '../utils/localization';

const PRODUCTS_COLLECTION = 'products';
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PRODUCT_IMAGES = 12;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const CLOUDINARY_PREFIX = 'cloudinary:';
const CLOUDINARY_PRODUCT_PREFIX = 'cloudinary:aria-carpet/products/';

export interface CleanupImagesResult {
  deleted: string[];
  failed: { storagePath: string; error: string }[];
}

export function isCloudinaryStoragePath(storagePath: string): boolean {
  return storagePath.startsWith(CLOUDINARY_PRODUCT_PREFIX);
}

export interface ProductInput {
  sku: string;
  slug?: string;
  categoryId?: string;
  subcategoryId?: string;
  name: LocalizedText;
  description: LocalizedText;
  mainImageUrl: string;
  images: ProductImage[];
  material: LocalizedText;
  materialCategory: MaterialCategory;
  color: LocalizedText;
  pattern: string;
  reedCount: string;
  density: string;
  dimensionsLabel: string;
  widthCm: number;
  lengthCm: number;
  dimensionCategory: DimensionCategory;
  priceToman: number;
  priceUsd: number;
  stockQuantity: number;
  availability: AvailabilityStatus;
  isActive: boolean;
  featured: boolean;
  badge: ProductBadge;
  discountLabel: string;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapLocalized(raw: unknown): LocalizedText {
  const obj = (raw ?? {}) as Partial<LocalizedText>;
  return {
    fa: typeof obj.fa === 'string' ? obj.fa : '',
    en: typeof obj.en === 'string' ? obj.en : '',
    ar: typeof obj.ar === 'string' ? obj.ar : '',
  };
}

function mapProductDoc(id: string, data: Record<string, unknown>): Product {
  const rawImages = Array.isArray(data.images) ? data.images : [];
  const images: ProductImage[] = rawImages
    .map((entry, idx) => {
      const img = (entry ?? {}) as Record<string, unknown>;
      if (typeof img.url !== 'string' || !img.url) return null;
      return {
        id: typeof img.id === 'string' ? img.id : `img-${idx + 1}`,
        url: img.url,
        storagePath: typeof img.storagePath === 'string' ? img.storagePath : '',
        alt: typeof img.alt === 'string' ? img.alt : '',
        sortOrder: typeof img.sortOrder === 'number' ? img.sortOrder : idx,
        isPrimary: Boolean(img.isPrimary),
      };
    })
    .filter((x): x is ProductImage => x !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const primaryImg = images.find((img) => img.isPrimary) ?? images[0];
  const mainImageUrl =
    typeof data.mainImageUrl === 'string' && data.mainImageUrl
      ? data.mainImageUrl
      : primaryImg?.url ?? '';

  return {
    id,
    sku: typeof data.sku === 'string' ? data.sku : '',
    slug: typeof data.slug === 'string' ? data.slug : id,
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : '',
    subcategoryId: typeof data.subcategoryId === 'string' ? data.subcategoryId : '',
    name: mapLocalized(data.name),
    description: mapLocalized(data.description),
    mainImageUrl,
    images,
    material: mapLocalized(data.material),
    materialCategory: (data.materialCategory as MaterialCategory) || 'wool',
    color: mapLocalized(data.color),
    pattern: typeof data.pattern === 'string' ? data.pattern : '',
    reedCount: typeof data.reedCount === 'string' ? data.reedCount : '',
    density: typeof data.density === 'string' ? data.density : '',
    dimensionsLabel: typeof data.dimensionsLabel === 'string' ? data.dimensionsLabel : '',
    widthCm: typeof data.widthCm === 'number' ? data.widthCm : 0,
    lengthCm: typeof data.lengthCm === 'number' ? data.lengthCm : 0,
    dimensionCategory: (data.dimensionCategory as DimensionCategory) || 'medium',
    priceToman: typeof data.priceToman === 'number' ? Math.max(0, Math.round(data.priceToman)) : 0,
    priceUsd: typeof data.priceUsd === 'number' ? Math.max(0, data.priceUsd) : 0,
    stockQuantity:
      typeof data.stockQuantity === 'number' ? Math.max(0, Math.round(data.stockQuantity)) : 0,
    availability: (data.availability as AvailabilityStatus) || 'in_stock',
    isActive: data.isActive === true,
    featured: Boolean(data.featured),
    badge: (data.badge as ProductBadge) || (data.featured ? 'featured' : 'none'),
    discountLabel: typeof data.discountLabel === 'string' ? data.discountLabel : '',
    isDemo: false,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function buildProductDocId(): string {
  const base =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `prod-${base}`;
}

export function inferDimensionCategory(widthCm: number, lengthCm: number): DimensionCategory {
  const maxDim = Math.max(widthCm || 0, lengthCm || 0);
  if (maxDim <= 0) return 'medium';
  if (maxDim <= 220) return 'small';
  if (maxDim <= 310) return 'medium';
  if (maxDim <= 380) return 'large';
  return 'oversize';
}

function normalizeImages(images: ProductImage[]): { images: ProductImage[]; mainImageUrl: string } {
  const sliced = images.slice(0, MAX_PRODUCT_IMAGES).map((img, idx) => ({
    id: img.id.slice(0, 128),
    url: img.url.trim().slice(0, 1000),
    storagePath: img.storagePath.trim().slice(0, 300),
    alt: img.alt.trim().slice(0, 200),
    sortOrder: idx,
    isPrimary: Boolean(img.isPrimary),
  }));

  if (sliced.length === 0) {
    return { images: [], mainImageUrl: '' };
  }

  let primaryIdx = sliced.findIndex((img) => img.isPrimary);
  if (primaryIdx === -1) primaryIdx = 0;

  const normalized = sliced.map((img, idx) => ({
    ...img,
    isPrimary: idx === primaryIdx,
  }));

  return {
    images: normalized,
    mainImageUrl: normalized[primaryIdx].url,
  };
}

function resolveProductImageMime(file: File): string {
  const normalized = normalizeImageMime(file);
  return ALLOWED_IMAGE_TYPES.includes(normalized) ? normalized : '';
}

export function validateProductImageFile(file: File): string | null {
  if (!resolveProductImageMime(file)) {
    return 'INVALID_IMAGE_TYPE';
  }
  if (file.size <= 0 || file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return 'INVALID_IMAGE_SIZE';
  }
  return null;
}

export interface UploadProductImageOptions {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function createCodedError(message: string, code: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string };
  error.code = code;
  return error;
}

export async function uploadProductImage(
  productId: string,
  file: File,
  alt = '',
  options: UploadProductImageOptions = {}
): Promise<ProductImage> {
  const err = validateProductImageFile(file);
  if (err) {
    throw createCodedError(err, err);
  }

  if (options.signal?.aborted) {
    throw createCodedError('Upload canceled.', 'storage/canceled');
  }

  const mimeType = resolveProductImageMime(file);
  if (!mimeType) {
    throw createCodedError('INVALID_IMAGE_TYPE', 'INVALID_IMAGE_TYPE');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw createCodedError('Admin authentication session is missing.', 'storage/unauthenticated');
  }

  let token: string;
  try {
    token = await currentUser.getIdToken();
  } catch {
    throw createCodedError('Failed to refresh authentication token.', 'storage/unauthenticated');
  }

  if (options.signal?.aborted) {
    throw createCodedError('Upload canceled.', 'storage/canceled');
  }

  const timeoutMs = options.timeoutMs ?? 45_000;
  options.onProgress?.(0);

  const result = await new Promise<{ id: string; url: string; storagePath: string }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;

      const finish = (callback: () => void) => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener('abort', handleAbort);
        xhr.onload = null;
        xhr.onerror = null;
        xhr.ontimeout = null;
        xhr.onabort = null;
        xhr.upload.onprogress = null;
        callback();
      };

      const handleAbort = () => {
        if (settled) return;
        xhr.abort();
        finish(() => reject(createCodedError('Upload canceled.', 'storage/canceled')));
      };

      xhr.open('POST', '/api/admin/product-images/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Content-Type', mimeType);
      xhr.setRequestHeader('X-Product-Id', productId);
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'carpet-image'));
      xhr.timeout = timeoutMs;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          options.onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onload = () =>
        finish(() => {
          let body: Record<string, unknown> = {};
          try {
            body = JSON.parse(xhr.responseText) as Record<string, unknown>;
          } catch {
            /* handled below */
          }
          if (
            xhr.status < 200 ||
            xhr.status >= 300 ||
            typeof body.id !== 'string' ||
            typeof body.url !== 'string' ||
            !body.url.startsWith('https://') ||
            typeof body.storagePath !== 'string' ||
            !body.storagePath.startsWith(CLOUDINARY_PREFIX)
          ) {
            const code = typeof body.error === 'string' ? body.error : `HTTP_${xhr.status}`;
            reject(createCodedError(code, code));
            return;
          }
          resolve({ id: body.id, url: body.url, storagePath: body.storagePath });
        });

      xhr.onerror = () =>
        finish(() =>
          reject(createCodedError('Network error during image upload.', 'UPLOAD_NETWORK_ERROR'))
        );
      xhr.ontimeout = () =>
        finish(() =>
          reject(createCodedError('Image upload timed out.', 'storage/retry-limit-exceeded'))
        );
      xhr.onabort = () =>
        finish(() => reject(createCodedError('Upload canceled.', 'storage/canceled')));

      options.signal?.addEventListener('abort', handleAbort, { once: true });
      if (options.signal?.aborted) {
        handleAbort();
        return;
      }

      xhr.send(file);
    }
  );

  if (options.signal?.aborted) {
    void cleanupOrphanProductImages([result.storagePath], productId);
    throw createCodedError('Upload canceled.', 'storage/canceled');
  }

  options.onProgress?.(100);

  return {
    id: result.id,
    url: result.url,
    storagePath: result.storagePath,
    alt: alt.trim().slice(0, 200),
    sortOrder: 0,
    isPrimary: false,
  };
}

export async function deleteProductImageFromStorage(
  storagePath: string,
  productId: string
): Promise<'deleted' | 'skipped'> {
  // Never touch legacy Firebase Storage paths or non-Cloudinary assets
  if (!storagePath || !isCloudinaryStoragePath(storagePath)) {
    return 'skipped';
  }

  const expectedPrefix = `${CLOUDINARY_PRODUCT_PREFIX}${productId}/`;
  if (!productId || !storagePath.startsWith(expectedPrefix)) {
    throw createCodedError('Image does not belong to this product.', 'IMAGE_PRODUCT_MISMATCH');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw createCodedError('Admin authentication session is missing.', 'storage/unauthenticated');
  }

  let token: string;
  try {
    token = await currentUser.getIdToken();
  } catch {
    throw createCodedError('Failed to refresh authentication token.', 'storage/unauthenticated');
  }

  const response = await fetch('/api/admin/product-images', {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ storagePath, productId }),
    signal: AbortSignal.timeout(20_000),
  });

  if (response.status === 204 || response.ok) {
    return 'deleted';
  }

  let code = `HTTP_${response.status}`;
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === 'string' && body.error.trim().length > 0) {
      code = body.error.trim();
    }
  } catch {
    /* keep HTTP status code */
  }
  throw createCodedError(code, code);
}

export async function cleanupOrphanProductImages(
  paths: string[],
  productId: string
): Promise<CleanupImagesResult> {
  const unique = Array.from(new Set(paths.filter((p) => isCloudinaryStoragePath(p))));
  if (unique.length === 0) {
    return { deleted: [], failed: [] };
  }

  const outcomes = await Promise.allSettled(
    unique.map((p) => deleteProductImageFromStorage(p, productId))
  );

  const deleted: string[] = [];
  const failed: { storagePath: string; error: string }[] = [];

  outcomes.forEach((outcome, index) => {
    const path = unique[index];
    if (outcome.status === 'fulfilled') {
      if (outcome.value === 'deleted') deleted.push(path);
    } else {
      const reason = outcome.reason;
      const errorCode =
        typeof reason === 'object' && reason !== null && 'code' in reason
          ? String((reason as { code?: unknown }).code ?? 'CLOUDINARY_DELETE_FAILED')
          : reason instanceof Error
            ? reason.message
            : 'CLOUDINARY_DELETE_FAILED';
      failed.push({ storagePath: path, error: errorCode });
    }
  });

  return { deleted, failed };
}

export function filterAndSortProducts(
  source: Product[],
  filters: ProductQueryFilters = {},
  locale: Locale = 'fa'
): Product[] {
  let items = [...source];

  if (filters.categoryId && filters.categoryId !== 'all') {
    items = items.filter(
      (p) => p.categoryId === filters.categoryId || p.subcategoryId === filters.categoryId
    );
  }

  if (filters.subcategoryId && filters.subcategoryId !== 'all') {
    items = items.filter((p) => p.subcategoryId === filters.subcategoryId);
  }

  if (filters.dimensionCategory && filters.dimensionCategory !== 'all') {
    items = items.filter((p) => p.dimensionCategory === filters.dimensionCategory);
  }

  if (filters.materialCategory && filters.materialCategory !== 'all') {
    items = items.filter((p) => p.materialCategory === filters.materialCategory);
  }

  if (filters.featuredOnly) {
    items = items.filter((p) => p.featured || p.badge === 'featured');
  }

  const term = filters.search?.trim().toLowerCase();
  if (term) {
    items = items.filter((p) => {
      const haystacks = [
        p.sku,
        p.slug,
        p.pattern,
        p.reedCount,
        p.density,
        p.dimensionsLabel,
        p.name.fa,
        p.name.en,
        p.name.ar,
        p.material.fa,
        p.material.en,
        p.material.ar,
        p.color.fa,
        p.color.en,
        p.color.ar,
      ];
      return haystacks.some((h) => h.toLowerCase().includes(term));
    });
  }

  const sort = filters.sort ?? 'featured';
  items.sort((a, b) => {
    if (sort === 'price_asc') {
      return getProductPriceForLocale(a, locale) - getProductPriceForLocale(b, locale);
    }
    if (sort === 'price_desc') {
      return getProductPriceForLocale(b, locale) - getProductPriceForLocale(a, locale);
    }
    if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt);
    if (sort === 'name_asc') {
      const aName = getStrictLocalizedText(a.name, locale, a.sku);
      const bName = getStrictLocalizedText(b.name, locale, b.sku);
      return aName.localeCompare(bName, locale);
    }
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return items;
}

export const productsService = {
  /** Public storefront query: active real products only. */
  async listActive(): Promise<Product[]> {
    try {
      const q = query(collection(db, PRODUCTS_COLLECTION), where('isActive', '==', true));
      const snap = await retryOnTransientOffline(() => getDocs(q));
      return snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  },

  /** Admin query: all products (active + inactive drafts). */
  async listAllForAdmin(): Promise<Product[]> {
    try {
      const snap = await getDocs(collection(db, PRODUCTS_COLLECTION));
      return snap.docs
        .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  },

  async create(
    productId: string,
    input: ProductInput,
    existingProducts: Product[]
  ): Promise<Product> {
    const sku = input.sku.trim();
    if (sku.length < 2) throw new Error('SKU_REQUIRED');
    if (existingProducts.some((p) => p.sku.toLowerCase() === sku.toLowerCase())) {
      throw new Error('SKU_DUPLICATE');
    }

    const baseSlug = slugifyValue(input.slug?.trim() || `${sku}-${input.name.en || ''}`, 'carpet');
    const slugTaken = existingProducts.some((p) => p.slug.toLowerCase() === baseSlug.toLowerCase());
    const finalSlug = slugTaken ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const { images, mainImageUrl } = normalizeImages(input.images);
    const widthCm = Math.max(0, Math.min(5000, Number(input.widthCm) || 0));
    const lengthCm = Math.max(0, Math.min(5000, Number(input.lengthCm) || 0));
    const priceToman = Math.max(0, Math.round(Number(input.priceToman) || 0));
    const priceUsd = Math.max(0, Number((Number(input.priceUsd) || 0).toFixed(2)));
    const stockQuantity = Math.max(0, Math.round(Number(input.stockQuantity) || 0));

    const payload = {
      sku: sku.slice(0, 64),
      slug: finalSlug.slice(0, 140),
      categoryId: (input.categoryId ?? '').trim(),
      subcategoryId: (input.subcategoryId ?? '').trim(),
      name: {
        fa: input.name.fa.trim().slice(0, 160),
        en: input.name.en.trim().slice(0, 160),
        ar: input.name.ar.trim().slice(0, 160),
      },
      description: {
        fa: input.description.fa.trim().slice(0, 4000),
        en: input.description.en.trim().slice(0, 4000),
        ar: input.description.ar.trim().slice(0, 4000),
      },
      mainImageUrl,
      images,
      material: {
        fa: input.material.fa.trim().slice(0, 140),
        en: input.material.en.trim().slice(0, 140),
        ar: input.material.ar.trim().slice(0, 140),
      },
      materialCategory: input.materialCategory,
      color: {
        fa: input.color.fa.trim().slice(0, 140),
        en: input.color.en.trim().slice(0, 140),
        ar: input.color.ar.trim().slice(0, 140),
      },
      pattern: input.pattern.trim().slice(0, 140),
      reedCount: input.reedCount.trim().slice(0, 60),
      density: input.density.trim().slice(0, 60),
      dimensionsLabel: input.dimensionsLabel.trim().slice(0, 100),
      widthCm,
      lengthCm,
      dimensionCategory: input.dimensionCategory || inferDimensionCategory(widthCm, lengthCm),
      priceToman,
      priceUsd,
      stockQuantity,
      availability: input.availability,
      isActive: Boolean(input.isActive),
      featured: Boolean(input.featured || input.badge === 'featured'),
      badge: input.badge,
      discountLabel: input.discountLabel.trim().slice(0, 60),
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, PRODUCTS_COLLECTION, productId), payload);
      const now = new Date().toISOString();
      return {
        id: productId,
        ...payload,
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${PRODUCTS_COLLECTION}/${productId}`);
    }
  },

  async update(
    productId: string,
    input: ProductInput,
    current: Product,
    existingProducts: Product[]
  ): Promise<Product> {
    const sku = input.sku.trim();
    if (sku.length < 2) throw new Error('SKU_REQUIRED');
    if (
      existingProducts.some(
        (p) => p.id !== productId && p.sku.toLowerCase() === sku.toLowerCase()
      )
    ) {
      throw new Error('SKU_DUPLICATE');
    }

    const { images, mainImageUrl } = normalizeImages(input.images);
    const widthCm = Math.max(0, Math.min(5000, Number(input.widthCm) || 0));
    const lengthCm = Math.max(0, Math.min(5000, Number(input.lengthCm) || 0));
    const priceToman = Math.max(0, Math.round(Number(input.priceToman) || 0));
    const priceUsd = Math.max(0, Number((Number(input.priceUsd) || 0).toFixed(2)));
    const stockQuantity = Math.max(0, Math.round(Number(input.stockQuantity) || 0));

    const payload = {
      sku: sku.slice(0, 64),
      slug: current.slug,
      categoryId: (input.categoryId ?? current.categoryId ?? '').trim(),
      subcategoryId: (input.subcategoryId ?? current.subcategoryId ?? '').trim(),
      name: {
        fa: input.name.fa.trim().slice(0, 160),
        en: input.name.en.trim().slice(0, 160),
        ar: input.name.ar.trim().slice(0, 160),
      },
      description: {
        fa: input.description.fa.trim().slice(0, 4000),
        en: input.description.en.trim().slice(0, 4000),
        ar: input.description.ar.trim().slice(0, 4000),
      },
      mainImageUrl,
      images,
      material: {
        fa: input.material.fa.trim().slice(0, 140),
        en: input.material.en.trim().slice(0, 140),
        ar: input.material.ar.trim().slice(0, 140),
      },
      materialCategory: input.materialCategory,
      color: {
        fa: input.color.fa.trim().slice(0, 140),
        en: input.color.en.trim().slice(0, 140),
        ar: input.color.ar.trim().slice(0, 140),
      },
      pattern: input.pattern.trim().slice(0, 140),
      reedCount: input.reedCount.trim().slice(0, 60),
      density: input.density.trim().slice(0, 60),
      dimensionsLabel: input.dimensionsLabel.trim().slice(0, 100),
      widthCm,
      lengthCm,
      dimensionCategory: input.dimensionCategory || inferDimensionCategory(widthCm, lengthCm),
      priceToman,
      priceUsd,
      stockQuantity,
      availability: input.availability,
      isActive: Boolean(input.isActive),
      featured: Boolean(input.featured || input.badge === 'featured'),
      badge: input.badge,
      discountLabel: input.discountLabel.trim().slice(0, 60),
      isDemo: false,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(doc(db, PRODUCTS_COLLECTION, productId), payload);
      return {
        ...current,
        ...payload,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${PRODUCTS_COLLECTION}/${productId}`);
    }
  },

  async setActive(product: Product, nextActive: boolean): Promise<Product> {
    try {
      await updateDoc(doc(db, PRODUCTS_COLLECTION, product.id), {
        isActive: nextActive,
        updatedAt: serverTimestamp(),
      });
      return {
        ...product,
        isActive: nextActive,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${PRODUCTS_COLLECTION}/${product.id}`);
    }
  },

  async remove(product: Product): Promise<void> {
    try {
      await deleteDoc(doc(db, PRODUCTS_COLLECTION, product.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${PRODUCTS_COLLECTION}/${product.id}`);
    }

    // Best-effort cleanup of Cloudinary product images (legacy Firebase paths remain untouched)
    const cloudinaryPaths = product.images
      .map((img) => img.storagePath)
      .filter((p) => isCloudinaryStoragePath(p));
    if (cloudinaryPaths.length > 0) {
      const cleanupResult = await cleanupOrphanProductImages(cloudinaryPaths, product.id);
      if (cleanupResult.failed.length > 0) {
        console.error('[productsService.remove] failed to delete Cloudinary assets:', {
          productId: product.id,
          failed: cleanupResult.failed,
        });
      }
    }
  },
};
