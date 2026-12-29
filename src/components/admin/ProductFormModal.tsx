import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { formatAdminFirestoreError, getFirebaseErrorCode } from '../../lib/firebase';
import {
  buildProductDocId,
  deleteProductImageFromStorage,
  inferDimensionCategory,
  MAX_PRODUCT_IMAGES,
  productsService,
  uploadProductImage,
  validateProductImageFile,
} from '../../services/productsService';
import type {
  AvailabilityStatus,
  Category,
  DimensionCategory,
  MaterialCategory,
  Product,
  ProductBadge,
  ProductImage,
} from '../../types/commerce';
import {
  ALL_LOCALES,
  evaluateProductTranslation,
  formatIssueReason,
  getAdminReferenceText,
  getStringTranslationState,
  LOCALE_SHORT_LABELS,
  tr,
  type FieldTranslationState,
} from '../../utils/localization';
import { TranslationStatusBadge } from './TranslationStatusBadge';

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  categories: Category[];
  existingProducts: Product[];
  onClose: () => void;
  onSaved: (product: Product, isNew: boolean) => void;
}

const MATERIAL_OPTIONS: { value: MaterialCategory; fa: string; en: string; ar: string }[] = [
  { value: 'wool', fa: 'پشم طبیعی', en: 'Pure Wool', ar: 'صوف طبيعي' },
  { value: 'silk', fa: 'تمام ابریشم', en: 'Pure Silk', ar: 'حرير خالص' },
  { value: 'wool_silk', fa: 'پشم و ابریشم', en: 'Wool & Silk', ar: 'صوف وحرير' },
  { value: 'acrylic', fa: 'اکریلیک هیت‌ست', en: 'Heat-Set Acrylic', ar: 'أكريليك' },
  { value: 'polyester', fa: 'پلی‌استر / ابریشم مصنوعی', en: 'Polyester / Faux Silk', ar: 'بوليستر' },
  { value: 'mixed', fa: 'الیاف ترکیبی', en: 'Mixed Fibers', ar: 'ألياف مختلطة' },
];

const AVAILABILITY_OPTIONS: { value: AvailabilityStatus; fa: string; en: string; ar: string }[] = [
  { value: 'in_stock', fa: 'موجود', en: 'In Stock', ar: 'متوفر' },
  { value: 'low_stock', fa: 'موجودی محدود', en: 'Low Stock', ar: 'مخزون محدود' },
  { value: 'made_to_order', fa: 'سفارش بافت', en: 'Made to Order', ar: 'حسب الطلب' },
  { value: 'out_of_stock', fa: 'ناموجود', en: 'Out of Stock', ar: 'غير متوفر' },
];

const BADGE_OPTIONS: { value: ProductBadge; fa: string; en: string; ar: string }[] = [
  { value: 'none', fa: 'بدون برچسب', en: 'None', ar: 'بدون وسم' },
  { value: 'featured', fa: 'ویژه', en: 'Featured', ar: 'مميز' },
  { value: 'discount', fa: 'تخفیف‌دار', en: 'Discounted', ar: 'مخفّض' },
];

const DIMENSION_OPTIONS: { value: DimensionCategory; fa: string; en: string; ar: string }[] = [
  { value: 'small', fa: 'کوچک (تا ۲۲۰ سم)', en: 'Small (up to 220 cm)', ar: 'صغير (حتى ٢٢٠ سم)' },
  { value: 'medium', fa: 'متوسط', en: 'Medium', ar: 'متوسط' },
  { value: 'large', fa: 'بزرگ', en: 'Large', ar: 'كبير' },
  { value: 'oversize', fa: 'بزرگ‌سالنی', en: 'Oversize', ar: 'كبير جداً' },
];

const TAB_DOT_COLOR: Record<FieldTranslationState, string> = {
  ok: 'bg-[#2F5237]',
  missing: 'bg-[#8D4B46]',
  needs_review: 'bg-[#9C815D]',
};

/** Upper bounds mirroring firestore.rules product validation rules. */
export const MAX_PRICE_TOMAN = 50_000_000_000;
export const MAX_PRICE_USD = 5_000_000;
export const MAX_STOCK_QUANTITY = 100_000;
export const MAX_DIMENSION_CM = 5_000;

export type NumericParseResult =
  | { ok: true; value: number }
  | { ok: false; reason: 'invalid' | 'negative' | 'max' };

/**
 * Normalizes Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII, converts
 * Arabic decimal separator (٫) to ".", and strips thousands separators/spaces.
 */
export function normalizeNumericInput(raw: string): string {
  return raw
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/\u066B/g, '.')
    .replace(/[,\u066C\s\u200C]/g, '');
}

export function parseValidatedInteger(raw: string, max: number): NumericParseResult {
  const normalized = normalizeNumericInput(raw);
  if (normalized === '') return { ok: true, value: 0 };
  if (normalized.startsWith('-')) return { ok: false, reason: 'negative' };
  if (!/^\d+$/.test(normalized)) return { ok: false, reason: 'invalid' };
  const value = Number(normalized);
  if (!Number.isSafeInteger(value) || value < 0) return { ok: false, reason: 'max' };
  if (value > max) return { ok: false, reason: 'max' };
  return { ok: true, value };
}

export function parseValidatedDecimal(raw: string, max: number): NumericParseResult {
  const normalized = normalizeNumericInput(raw);
  if (normalized === '') return { ok: true, value: 0 };
  if (normalized.startsWith('-')) return { ok: false, reason: 'negative' };
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return { ok: false, reason: 'invalid' };
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return { ok: false, reason: 'invalid' };
  if (value > max) return { ok: false, reason: 'max' };
  return { ok: true, value };
}

class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

function formatStorageUploadError(err: unknown, locale: Locale, action: 'upload' | 'replace'): string {
  if (err instanceof UploadValidationError) {
    return err.message;
  }

  const code = getFirebaseErrorCode(err);
  const suffix = code ? ` (${code})` : '';

  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') {
    return `${tr(
      locale,
      'آپلود تصویر مجاز نشد. لطفاً وضعیت ورود مدیر و تنظیمات دسترسی فضای ذخیره‌سازی را بررسی کنید.',
      'Image upload was denied. Please verify admin sign-in status and storage permissions.',
      'رُفض رفع الصورة. يرجى التحقق من تسجيل دخول المدير وصلاحيات مساحة التخزين.'
    )}${suffix}`;
  }

  if (code === 'storage/quota-exceeded') {
    return `${tr(
      locale,
      'سهمیه فضای ذخیره‌سازی تصاویر پر شده است.',
      'Image storage quota has been exceeded.',
      'تم تجاوز حصة مساحة تخزين الصور.'
    )}${suffix}`;
  }

  if (code === 'storage/retry-limit-exceeded') {
    return `${tr(
      locale,
      'زمان بارگذاری تصویر به پایان رسید. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
      'Image upload timed out. Please check your connection and try again.',
      'انتهت مهلة رفع الصورة. يرجى التحقق من الاتصال والمحاولة مجدداً.'
    )}${suffix}`;
  }

  if (code === 'storage/canceled') {
    return `${tr(
      locale,
      'بارگذاری تصویر لغو شد.',
      'Image upload was canceled.',
      'تم إلغاء رفع الصورة.'
    )}${suffix}`;
  }

  if (action === 'replace') {
    return `${tr(
      locale,
      'خطا در جایگزینی تصویر. لطفاً دوباره تلاش کنید.',
      'Failed to replace image. Please try again.',
      'فشل استبدال الصورة. يرجى المحاولة مرة أخرى.'
    )}${suffix}`;
  }

  return `${tr(
    locale,
    'خطا در بارگذاری تصویر. لطفاً دوباره تلاش کنید.',
    'Image upload failed. Please try again.',
    'فشل رفع الصورة. يرجى المحاولة مرة أخرى.'
  )}${suffix}`;
}

export function ProductFormModal({
  isOpen,
  editingProduct,
  categories,
  existingProducts,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { locale, dir } = useLocale();

  const modalRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const sessionUploadedPathsRef = useRef<string[]>([]);
  const initializedSessionRef = useRef<string | null>(null);
  const needsDefaultCategoryRef = useRef(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);

  const [draftProductId, setDraftProductId] = useState('');
  const [langTab, setLangTab] = useState<'fa' | 'en' | 'ar'>('fa');

  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [descFa, setDescFa] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [materialFa, setMaterialFa] = useState('');
  const [materialEn, setMaterialEn] = useState('');
  const [materialAr, setMaterialAr] = useState('');
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory>('wool');
  const [colorFa, setColorFa] = useState('');
  const [colorEn, setColorEn] = useState('');
  const [colorAr, setColorAr] = useState('');
  const [pattern, setPattern] = useState('');
  const [reedCount, setReedCount] = useState('');
  const [density, setDensity] = useState('');
  const [dimensionsLabel, setDimensionsLabel] = useState('');
  const [widthCm, setWidthCm] = useState('');
  const [lengthCm, setLengthCm] = useState('');
  const [dimensionCategory, setDimensionCategory] = useState<DimensionCategory>('medium');
  const [priceToman, setPriceToman] = useState('');
  const [priceUsd, setPriceUsd] = useState('');
  const [stockQuantity, setStockQuantity] = useState('1');
  const [availability, setAvailability] = useState<AvailabilityStatus>('in_stock');
  const [isActive, setIsActive] = useState(true);
  const [badge, setBadge] = useState<ProductBadge>('none');
  const [discountLabel, setDiscountLabel] = useState('');
  const [images, setImages] = useState<ProductImage[]>([]);
  const [removedStoragePaths, setRemovedStoragePaths] = useState<string[]>([]);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleCancelOrClose = useCallback(() => {
    if (saving) return;
    const orphanPaths = [...sessionUploadedPathsRef.current];
    sessionUploadedPathsRef.current = [];
    if (orphanPaths.length > 0) {
      void Promise.all(orphanPaths.map((p) => deleteProductImageFromStorage(p)));
    }
    onClose();
  }, [saving, onClose]);

  useDrawerA11y({
    isOpen,
    onClose: handleCancelOrClose,
    containerRef: modalRef,
    initialFocusRef: modalRef,
  });

  const mainCategories = useMemo(
    () =>
      categories
        .filter((c) => !c.parentId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const mainCategoriesRef = useRef(mainCategories);
  mainCategoriesRef.current = mainCategories;

  const subCategories = useMemo(
    () =>
      categories
        .filter((c) => c.parentId === categoryId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories, categoryId]
  );

  const translationReport = useMemo(
    () =>
      evaluateProductTranslation({
        name: { fa: nameFa, en: nameEn, ar: nameAr },
        description: { fa: descFa, en: descEn, ar: descAr },
        material: { fa: materialFa, en: materialEn, ar: materialAr },
        color: { fa: colorFa, en: colorEn, ar: colorAr },
        pattern,
        reedCount,
        density,
        dimensionsLabel,
        widthCm: (() => {
          const parsed = parseValidatedDecimal(widthCm, MAX_DIMENSION_CM);
          return parsed.ok ? parsed.value : 0;
        })(),
        lengthCm: (() => {
          const parsed = parseValidatedDecimal(lengthCm, MAX_DIMENSION_CM);
          return parsed.ok ? parsed.value : 0;
        })(),
        badge,
        discountLabel,
      }),
    [
      nameFa,
      nameEn,
      nameAr,
      descFa,
      descEn,
      descAr,
      materialFa,
      materialEn,
      materialAr,
      colorFa,
      colorEn,
      colorAr,
      pattern,
      reedCount,
      density,
      dimensionsLabel,
      widthCm,
      lengthCm,
      badge,
      discountLabel,
    ]
  );

  const activeNameState = getStringTranslationState(
    langTab === 'fa' ? nameFa : langTab === 'en' ? nameEn : nameAr,
    langTab
  );

  useEffect(() => {
    if (!isOpen) {
      initializedSessionRef.current = null;
      needsDefaultCategoryRef.current = false;
      return;
    }

    const sessionKey = editingProduct ? `edit:${editingProduct.id}` : 'new';
    if (initializedSessionRef.current === sessionKey) {
      return;
    }
    initializedSessionRef.current = sessionKey;

    setError(null);
    setUploadError(null);
    setRemovedStoragePaths([]);
    sessionUploadedPathsRef.current = [];
    setLangTab('fa');

    if (editingProduct) {
      needsDefaultCategoryRef.current = false;
      setDraftProductId(editingProduct.id);
      setNameFa(editingProduct.name.fa);
      setNameEn(editingProduct.name.en);
      setNameAr(editingProduct.name.ar);
      setSku(editingProduct.sku);
      setCategoryId(editingProduct.categoryId);
      setSubcategoryId(editingProduct.subcategoryId);
      setDescFa(editingProduct.description.fa);
      setDescEn(editingProduct.description.en);
      setDescAr(editingProduct.description.ar);
      setMaterialFa(editingProduct.material.fa);
      setMaterialEn(editingProduct.material.en);
      setMaterialAr(editingProduct.material.ar);
      setMaterialCategory(editingProduct.materialCategory);
      setColorFa(editingProduct.color.fa);
      setColorEn(editingProduct.color.en);
      setColorAr(editingProduct.color.ar);
      setPattern(editingProduct.pattern);
      setReedCount(editingProduct.reedCount);
      setDensity(editingProduct.density);
      setDimensionsLabel(editingProduct.dimensionsLabel);
      setWidthCm(editingProduct.widthCm ? String(editingProduct.widthCm) : '');
      setLengthCm(editingProduct.lengthCm ? String(editingProduct.lengthCm) : '');
      setDimensionCategory(editingProduct.dimensionCategory);
      setPriceToman(editingProduct.priceToman > 0 ? String(editingProduct.priceToman) : '');
      setPriceUsd(editingProduct.priceUsd > 0 ? String(editingProduct.priceUsd) : '');
      setStockQuantity(String(editingProduct.stockQuantity));
      setAvailability(editingProduct.availability);
      setIsActive(editingProduct.isActive);
      setBadge(editingProduct.badge || (editingProduct.featured ? 'featured' : 'none'));
      setDiscountLabel(editingProduct.discountLabel);
      setImages([...editingProduct.images].sort((a, b) => a.sortOrder - b.sortOrder));
    } else {
      const defaultCategoryId = mainCategoriesRef.current[0]?.id ?? '';
      needsDefaultCategoryRef.current = !defaultCategoryId;
      setDraftProductId(buildProductDocId());
      setNameFa('');
      setNameEn('');
      setNameAr('');
      setSku('');
      setCategoryId(defaultCategoryId);
      setSubcategoryId('');
      setDescFa('');
      setDescEn('');
      setDescAr('');
      setMaterialFa('');
      setMaterialEn('');
      setMaterialAr('');
      setMaterialCategory('wool');
      setColorFa('');
      setColorEn('');
      setColorAr('');
      setPattern('');
      setReedCount('');
      setDensity('');
      setDimensionsLabel('');
      setWidthCm('');
      setLengthCm('');
      setDimensionCategory('medium');
      setPriceToman('');
      setPriceUsd('');
      setStockQuantity('1');
      setAvailability('in_stock');
      setIsActive(true);
      setBadge('none');
      setDiscountLabel('');
      setImages([]);
    }
  }, [isOpen, editingProduct]);

  useEffect(() => {
    if (!isOpen || editingProduct || !needsDefaultCategoryRef.current) return;
    if (mainCategories.length > 0) {
      setCategoryId((prev) => prev || mainCategories[0].id);
      needsDefaultCategoryRef.current = false;
    }
  }, [isOpen, editingProduct, mainCategories]);

  useEffect(() => {
    if (!categoryId) {
      setSubcategoryId('');
      return;
    }
    const validSubs = categories.filter((c) => c.parentId === categoryId);
    if (subcategoryId && !validSubs.some((s) => s.id === subcategoryId)) {
      setSubcategoryId('');
    }
  }, [categoryId, categories, subcategoryId]);

  const handleUploadFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    event.target.value = '';
    if (!fileList || fileList.length === 0) return;

    setUploadError(null);
    const remaining = MAX_PRODUCT_IMAGES - images.length;
    if (remaining <= 0) {
      setUploadError(
        tr(
          locale,
          `حداکثر ${MAX_PRODUCT_IMAGES} تصویر برای هر فرش مجاز است.`,
          `Maximum ${MAX_PRODUCT_IMAGES} images allowed per carpet.`,
          `الحد الأقصى هو ${MAX_PRODUCT_IMAGES} صورة لكل سجادة.`
        )
      );
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    try {
      const uploaded: ProductImage[] = [];
      for (const file of files) {
        const check = validateProductImageFile(file);
        if (check === 'INVALID_IMAGE_TYPE') {
          throw new UploadValidationError(
            tr(
              locale,
              'فقط فرمت‌های JPG، PNG و WEBP مجاز هستند.',
              'Only JPG, PNG, and WEBP images are allowed.',
              'تُقبل فقط صيغ JPG و PNG و WEBP.'
            )
          );
        }
        if (check === 'INVALID_IMAGE_SIZE') {
          throw new UploadValidationError(
            tr(
              locale,
              'حجم هر تصویر نباید بیشتر از ۵ مگابایت باشد.',
              'Each image must be 5 MB or smaller.',
              'يجب ألا يتجاوز حجم كل صورة 5 ميجابايت.'
            )
          );
        }
        const img = await uploadProductImage(draftProductId, file, nameEn || sku || file.name);
        if (img.storagePath) {
          sessionUploadedPathsRef.current.push(img.storagePath);
        }
        uploaded.push(img);
      }

      setImages((prev) => {
        const combined = [...prev, ...uploaded];
        const hasPrimary = combined.some((i) => i.isPrimary);
        return combined.map((item, idx) => ({
          ...item,
          sortOrder: idx,
          isPrimary: hasPrimary ? item.isPrimary : idx === 0,
        }));
      });
    } catch (err) {
      setUploadError(formatStorageUploadError(err, locale, 'upload'));
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const idx = replacingIndex;
    setReplacingIndex(null);
    if (!file || idx === null) return;

    setUploadError(null);
    setUploading(true);
    try {
      const check = validateProductImageFile(file);
      if (check) {
        throw new UploadValidationError(
          check === 'INVALID_IMAGE_TYPE'
            ? tr(
                locale,
                'فقط فرمت‌های JPG، PNG و WEBP مجاز هستند.',
                'Only JPG, PNG, and WEBP images are allowed.',
                'تُقبل فقط صيغ JPG و PNG و WEBP.'
              )
            : tr(
                locale,
                'حجم تصویر نباید بیشتر از ۵ مگابایت باشد.',
                'Image must be 5 MB or smaller.',
                'يجب ألا يتجاوز حجم الصورة 5 ميجابايت.'
              )
        );
      }
      const nextImg = await uploadProductImage(draftProductId, file, nameEn || sku || file.name);
      if (nextImg.storagePath) {
        sessionUploadedPathsRef.current.push(nextImg.storagePath);
      }
      const oldImg = images[idx];
      if (oldImg?.storagePath) {
        setRemovedStoragePaths((prev) => [...prev, oldImg.storagePath]);
      }
      setImages((prev) =>
        prev.map((item, i) =>
          i === idx ? { ...nextImg, sortOrder: idx, isPrimary: item.isPrimary } : item
        )
      );
    } catch (err) {
      setUploadError(formatStorageUploadError(err, locale, 'replace'));
    } finally {
      setUploading(false);
    }
  };

  const setPrimaryImage = (idx: number) => {
    setImages((prev) => prev.map((img, i) => ({ ...img, isPrimary: i === idx })));
  };

  const moveImage = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy.map((img, i) => ({ ...img, sortOrder: i }));
    });
  };

  const removeImage = (idx: number) => {
    const removed = images[idx];
    if (removed?.storagePath) {
      setRemovedStoragePaths((prev) => [...prev, removed.storagePath]);
    }
    setImages((prev) => {
      const remaining = prev.filter((_, i) => i !== idx);
      if (remaining.length === 0) return [];
      const hasPrimary = remaining.some((i) => i.isPrimary);
      return remaining.map((img, i) => ({
        ...img,
        sortOrder: i,
        isPrimary: hasPrimary ? img.isPrimary : i === 0,
      }));
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || uploading) return;
    setError(null);

    if (!nameFa.trim()) {
      setLangTab('fa');
      setError(
        tr(
          locale,
          'وارد کردن نام فارسی فرش الزامی است.',
          'Persian carpet name is required.',
          'اسم السجادة بالفارسية مطلوب.'
        )
      );
      return;
    }

    if (sku.trim().length < 2) {
      setError(
        tr(
          locale,
          'کد اختصاصی محصول (حداقل ۲ کاراکتر) الزامی است.',
          'SKU (min 2 characters) is required.',
          'رمز المنتج (حرفان على الأقل) مطلوب.'
        )
      );
      return;
    }

    if (!categoryId) {
      setError(
        tr(
          locale,
          'انتخاب دسته‌بندی اصلی الزامی است. ابتدا در تب «مدیریت دسته‌بندی‌ها» دسته‌بندی بسازید.',
          'Main category is required. Create categories first in Category Management.',
          'اختيار الفئة الرئيسية مطلوب. يرجى إنشاء الفئات أولاً.'
        )
      );
      return;
    }

    if (!dimensionsLabel.trim()) {
      setError(
        tr(
          locale,
          'وارد کردن ابعاد فرش (مثلاً ۲۰۰×۳۰۰ سانتی‌متر) الزامی است.',
          'Dimensions label is required.',
          'إدخال مقاس السجادة مطلوب.'
        )
      );
      return;
    }

    const tomanResult = parseValidatedInteger(priceToman, MAX_PRICE_TOMAN);
    if (!tomanResult.ok) {
      if (tomanResult.reason === 'max') {
        setError(
          tr(
            locale,
            'قیمت تومان نمی‌تواند بیشتر از ۵۰٬۰۰۰٬۰۰۰٬۰۰۰ باشد.',
            'Toman price cannot exceed 50,000,000,000.',
            'لا يمكن أن يتجاوز السعر بالتومان 50,000,000,000.'
          )
        );
      } else if (tomanResult.reason === 'negative') {
        setError(
          tr(
            locale,
            'قیمت تومان نمی‌تواند منفی باشد.',
            'Toman price cannot be negative.',
            'لا يمكن أن يكون السعر بالتومان سالباً.'
          )
        );
      } else {
        setError(
          tr(
            locale,
            'قیمت تومان باید عدد صحیح معتبر باشد (اعداد فارسی، عربی یا انگلیسی مجاز هستند).',
            'Toman price must be a valid whole number.',
            'يجب أن يكون السعر بالتومان عدداً صحيحاً صالحاً.'
          )
        );
      }
      return;
    }

    const usdResult = parseValidatedDecimal(priceUsd, MAX_PRICE_USD);
    if (!usdResult.ok) {
      if (usdResult.reason === 'max') {
        setError(
          tr(
            locale,
            'قیمت دلار نمی‌تواند بیشتر از ۵٬۰۰۰٬۰۰۰ باشد.',
            'USD price cannot exceed 5,000,000.',
            'لا يمكن أن يتجاوز السعر بالدولار 5,000,000.'
          )
        );
      } else if (usdResult.reason === 'negative') {
        setError(
          tr(
            locale,
            'قیمت دلار نمی‌تواند منفی باشد.',
            'USD price cannot be negative.',
            'لا يمكن أن يكون السعر بالدولار سالباً.'
          )
        );
      } else {
        setError(
          tr(
            locale,
            'قیمت دلار باید عدد معتبر (حداکثر تا ۲ رقم اعشار) باشد.',
            'USD price must be a valid number with up to 2 decimal places.',
            'يجب أن يكون السعر بالدولار رقماً صالحاً بحد أقصى خانتين عشريتين.'
          )
        );
      }
      return;
    }

    const stockResult = parseValidatedInteger(stockQuantity, MAX_STOCK_QUANTITY);
    if (!stockResult.ok) {
      if (stockResult.reason === 'max') {
        setError(
          tr(
            locale,
            'موجودی انبار نمی‌تواند بیشتر از ۱۰۰٬۰۰۰ باشد.',
            'Stock quantity cannot exceed 100,000.',
            'لا يمكن أن يتجاوز المخزون 100,000.'
          )
        );
      } else if (stockResult.reason === 'negative') {
        setError(
          tr(
            locale,
            'موجودی انبار نمی‌تواند منفی باشد.',
            'Stock quantity cannot be negative.',
            'لا يمكن أن يكون المخزون سالباً.'
          )
        );
      } else {
        setError(
          tr(
            locale,
            'موجودی انبار باید عدد صحیح معتبر باشد.',
            'Stock quantity must be a valid whole number.',
            'يجب أن تكون الكمية عدداً صحيحاً صالحاً.'
          )
        );
      }
      return;
    }

    const widthResult = parseValidatedDecimal(widthCm, MAX_DIMENSION_CM);
    if (!widthResult.ok) {
      if (widthResult.reason === 'max') {
        setError(
          tr(
            locale,
            'عرض فرش نمی‌تواند بیشتر از ۵٬۰۰۰ سانتی‌متر باشد.',
            'Width cannot exceed 5,000 cm.',
            'لا يمكن أن يتجاوز العرض 5,000 سم.'
          )
        );
      } else if (widthResult.reason === 'negative') {
        setError(
          tr(
            locale,
            'عرض فرش نمی‌تواند منفی باشد.',
            'Width cannot be negative.',
            'لا يمكن أن يكون العرض سالباً.'
          )
        );
      } else {
        setError(
          tr(
            locale,
            'عرض فرش باید عدد معتبر (حداکثر تا ۲ رقم اعشار) باشد.',
            'Width must be a valid number with up to 2 decimal places.',
            'يجب أن يكون العرض رقماً صالحاً بحد أقصى خانتين عشريتين.'
          )
        );
      }
      return;
    }

    const lengthResult = parseValidatedDecimal(lengthCm, MAX_DIMENSION_CM);
    if (!lengthResult.ok) {
      if (lengthResult.reason === 'max') {
        setError(
          tr(
            locale,
            'طول فرش نمی‌تواند بیشتر از ۵٬۰۰۰ سانتی‌متر باشد.',
            'Length cannot exceed 5,000 cm.',
            'لا يمكن أن يتجاوز الطول 5,000 سم.'
          )
        );
      } else if (lengthResult.reason === 'negative') {
        setError(
          tr(
            locale,
            'طول فرش نمی‌تواند منفی باشد.',
            'Length cannot be negative.',
            'لا يمكن أن يكون الطول سالباً.'
          )
        );
      } else {
        setError(
          tr(
            locale,
            'طول فرش باید عدد معتبر (حداکثر تا ۲ رقم اعشار) باشد.',
            'Length must be a valid number with up to 2 decimal places.',
            'يجب أن يكون الطول رقماً صالحاً بحد أقصى خانتين عشريتين.'
          )
        );
      }
      return;
    }

    const parsedToman = tomanResult.value;
    const parsedUsd = usdResult.value;
    const parsedStock = stockResult.value;
    const wCm = widthResult.value;
    const lCm = lengthResult.value;
    const primaryImg = images.find((i) => i.isPrimary) ?? images[0];

    setSaving(true);
    try {
      const input = {
        sku: sku.trim(),
        categoryId,
        subcategoryId,
        name: { fa: nameFa.trim(), en: nameEn.trim(), ar: nameAr.trim() },
        description: { fa: descFa.trim(), en: descEn.trim(), ar: descAr.trim() },
        mainImageUrl: primaryImg?.url ?? '',
        images,
        material: { fa: materialFa.trim(), en: materialEn.trim(), ar: materialAr.trim() },
        materialCategory,
        color: { fa: colorFa.trim(), en: colorEn.trim(), ar: colorAr.trim() },
        pattern: pattern.trim(),
        reedCount: reedCount.trim(),
        density: density.trim(),
        dimensionsLabel: dimensionsLabel.trim(),
        widthCm: wCm,
        lengthCm: lCm,
        dimensionCategory: wCm > 0 || lCm > 0 ? inferDimensionCategory(wCm, lCm) : dimensionCategory,
        priceToman: parsedToman,
        priceUsd: parsedUsd,
        stockQuantity: parsedStock,
        availability: parsedStock === 0 && availability === 'in_stock' ? 'out_of_stock' : availability,
        isActive,
        featured: badge === 'featured',
        badge,
        discountLabel: discountLabel.trim(),
      };

      const saved = editingProduct
        ? await productsService.update(editingProduct.id, input, editingProduct, existingProducts)
        : await productsService.create(draftProductId, input, existingProducts);

      sessionUploadedPathsRef.current = [];
      await Promise.all(removedStoragePaths.map((p) => deleteProductImageFromStorage(p)));

      onSaved(saved, !editingProduct);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'SKU_DUPLICATE') {
        setError(
          tr(
            locale,
            'این کد محصول (SKU) قبلاً برای فرش دیگری ثبت شده است.',
            'This SKU already exists on another carpet.',
            'رمز المنتج (SKU) مستخدم بالفعل لسجادة أخرى.'
          )
        );
      } else {
        setError(
          formatAdminFirestoreError(
            err,
            locale,
            tr(
              locale,
              'ذخیره اطلاعات محصول انجام نشد. لطفاً دسترسی مدیر و اتصال اینترنت را بررسی کنید.',
              'Failed to save product. Please verify admin permissions and your connection.',
              'تعذر حفظ المنتج. يرجى التحقق من صلاحيات المدير والاتصال.'
            )
          )
        );
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const inputClass =
    'mt-1.5 min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3.5 py-2 text-[13px] text-[#141413] placeholder:text-[#8A8377] focus:border-[#9C815D] focus:outline-none';
  const labelClass = 'block text-[12px] font-medium text-[#3F3B34]';

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-end">
      <div
        onClick={handleCancelOrClose}
        className="absolute inset-0 bg-black/60"
        aria-hidden="true"
      />
      <aside
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={
          editingProduct
            ? tr(locale, 'ویرایش فرش', 'Edit Carpet', 'تعديل السجادة')
            : tr(locale, 'افزودن فرش جدید', 'Add New Carpet', 'إضافة سجادة جديدة')
        }
        className="relative z-10 flex h-full w-full max-w-3xl flex-col overflow-y-auto border-s border-[#D6D1C6] bg-[#FAF9F6] text-[#141413] focus:outline-none"
      >
        <div className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#D6D1C6] bg-[#FAF9F6] px-6 py-4">
          <div>
            <h2 className="text-[20px] font-semibold text-[#141413]">
              {editingProduct
                ? tr(locale, 'ویرایش فرش', 'Edit Carpet', 'تعديل السجادة')
                : tr(locale, 'افزودن فرش جدید', 'Add New Carpet', 'إضافة سجادة جديدة')}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6B655B]">
              {tr(
                locale,
                'ویرایش یک زبان، ترجمه‌های سایر زبان‌ها را پاک نمی‌کند. قیمت تومان و دلار مستقل ثبت می‌شوند.',
                'Editing one language preserves other translations. Toman (FA) and USD (EN/AR) prices are independent.',
                'تعديل لغة واحدة يحافظ على ترجمات اللغات الأخرى. التومان والدولار مستقلان.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancelOrClose}
            aria-label={tr(locale, 'بستن', 'Close', 'إغلاق')}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] text-[#141413] hover:border-[#141413]"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 space-y-8 p-6 sm:p-8">
          {/* Live Trilingual Sync Summary */}
          <div className="space-y-2.5 border border-[#D6D1C6] bg-[#FFFFFF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#141413]">
                {tr(
                  locale,
                  'وضعیت هماهنگی سه‌زبانه این محصول',
                  'Trilingual Sync Status',
                  'حالة المزامنة ثلاثية اللغات'
                )}
              </span>
              <TranslationStatusBadge report={translationReport} />
            </div>

            {translationReport.issues.length > 0 && (
              <ul className="list-disc space-y-1 border-t border-[#EFECE6] pt-2.5 ps-4 text-[11px] leading-[1.6] text-[#6B5335]">
                {translationReport.issues.map((issue, idx) => (
                  <li key={`${issue.field}-${issue.locale}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => setLangTab(issue.locale)}
                      className="cursor-pointer underline decoration-[#9C815D]/60 underline-offset-2 hover:text-[#141413]"
                    >
                      {formatIssueReason(issue, locale)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 1. Core Identity & Category */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E1D8] pb-2.5">
              <h3 className="text-[14px] font-semibold text-[#141413]">
                {tr(
                  locale,
                  '۱. اطلاعات پایه و دسته‌بندی',
                  '1. Basic Information & Category',
                  '١. المعلومات الأساسية والفئة'
                )}
              </h3>
              <div className="flex items-center gap-1 bg-[#ECE9E2] p-0.5">
                {ALL_LOCALES.map((code) => {
                  const st = translationReport.localeStates[code];
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLangTab(code)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-1 text-[11px] font-medium transition-colors ${
                        langTab === code
                          ? 'bg-[#FFFFFF] text-[#141413]'
                          : 'text-[#58554F] hover:text-[#141413]'
                      }`}
                    >
                      <span
                        className={`inline-block h-1.5 w-1.5 shrink-0 ${TAB_DOT_COLOR[st]}`}
                        aria-hidden="true"
                      />
                      <span>
                        {code === 'fa'
                          ? 'فارسی *'
                          : code === 'en'
                            ? 'English'
                            : 'العربية'}
                      </span>
                      <span className="text-[9px] text-[#7A7368]">
                        {LOCALE_SHORT_LABELS[code]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {langTab === 'fa' && (
                <div className="sm:col-span-2">
                  <label htmlFor="pf-name-fa" className={labelClass}>
                    نام فرش (فارسی) <span className="text-[#9C815D]">*</span>
                  </label>
                  <input
                    id="pf-name-fa"
                    type="text"
                    dir="rtl"
                    required
                    maxLength={160}
                    value={nameFa}
                    onChange={(e) => setNameFa(e.target.value)}
                    placeholder="مثلاً: فرش وینتیج نقره‌ای تبریز"
                    className={inputClass}
                  />
                </div>
              )}
              {langTab === 'en' && (
                <div className="sm:col-span-2">
                  <label htmlFor="pf-name-en" className={labelClass}>
                    Carpet Name (English)
                  </label>
                  <input
                    id="pf-name-en"
                    type="text"
                    dir="ltr"
                    maxLength={160}
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Tabriz Silver Vintage Carpet"
                    className={inputClass}
                  />
                  {activeNameState.reason === 'persian_in_en' && (
                    <p className="mt-1 text-[11px] text-[#8D4B46]">
                      {tr(
                        locale,
                        'هشدار: متن انگلیسی شامل حروف فارسی/عربی است و در نسخه انگلیسی نمایش داده نمی‌شود.',
                        'Warning: English name contains Persian/Arabic script and will be hidden on the EN site.',
                        'تحذير: الاسم الإنجليزي يحتوي على حروف فارسية/عربية ولن يُعرض في النسخة الإنجليزية.'
                      )}
                    </p>
                  )}
                </div>
              )}
              {langTab === 'ar' && (
                <div className="sm:col-span-2">
                  <label htmlFor="pf-name-ar" className={labelClass}>
                    اسم السجادة (العربية)
                  </label>
                  <input
                    id="pf-name-ar"
                    type="text"
                    dir="rtl"
                    maxLength={160}
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    placeholder="مثال: سجادة تبريز فينتاج فضية"
                    className={inputClass}
                  />
                  {activeNameState.reason === 'persian_chars_in_ar' && (
                    <p className="mt-1 text-[11px] text-[#8D4B46]">
                      {tr(
                        locale,
                        'هشدار: متن عربی شامل حروف یا واژگان فارسی (مانند پ، چ، ژ، گ، ک، ی) است.',
                        'Warning: Arabic name contains Persian-specific letters/words.',
                        'تحذير: الاسم العربي يحتوي على أحرف أو كلمات فارسية.'
                      )}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="pf-sku" className={labelClass}>
                  {tr(locale, 'کد اختصاصی محصول (SKU)', 'SKU Code', 'رمز المنتج (SKU)')}{' '}
                  <span className="text-[#9C815D]">*</span>
                </label>
                <input
                  id="pf-sku"
                  type="text"
                  dir="ltr"
                  required
                  maxLength={64}
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="AC-1024"
                  className={`${inputClass} font-mono text-start`}
                />
              </div>

              <div>
                <label htmlFor="pf-pattern" className={labelClass}>
                  {tr(locale, 'طرح فرش', 'Pattern / Design', 'النقشة / التصميم')}
                </label>
                <input
                  id="pf-pattern"
                  type="text"
                  maxLength={140}
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value)}
                  placeholder={tr(
                    locale,
                    'مثلاً: افشان، ترنج، ماهی، مدرن',
                    'Afshan, Medallion, Modern...',
                    'أفشان، ميدالية، عصري...'
                  )}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pf-cat" className={labelClass}>
                  {tr(locale, 'دسته‌بندی اصلی', 'Main Category', 'الفئة الرئيسية')}{' '}
                  <span className="text-[#9C815D]">*</span>
                </label>
                <select
                  id="pf-cat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {tr(
                      locale,
                      'انتخاب دسته‌بندی اصلی...',
                      'Select main category...',
                      'اختر الفئة الرئيسية...'
                    )}
                  </option>
                  {mainCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {getAdminReferenceText(cat.name, locale, cat.slug)}
                      {!cat.isActive
                        ? tr(locale, ' (غیرفعال)', ' (Inactive)', ' (غير نشط)')
                        : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pf-subcat" className={labelClass}>
                  {tr(locale, 'زیر دسته‌بندی', 'Subcategory', 'الفئة الفرعية')}
                </label>
                <select
                  id="pf-subcat"
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  disabled={subCategories.length === 0}
                  className={`${inputClass} disabled:opacity-60`}
                >
                  <option value="">
                    {subCategories.length === 0
                      ? tr(locale, 'بدون زیر دسته‌بندی', 'No subcategories', 'بدون فئة فرعية')
                      : tr(
                          locale,
                          'انتخاب زیر دسته‌بندی...',
                          'Select subcategory...',
                          'اختر الفئة الفرعية...'
                        )}
                  </option>
                  {subCategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {getAdminReferenceText(sub.name, locale, sub.slug)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 2. Independent Dual Pricing & Inventory */}
          <section className="space-y-4">
            <h3 className="border-b border-[#E5E1D8] pb-2.5 text-[14px] font-semibold text-[#141413]">
              {tr(
                locale,
                '۲. قیمت‌گذاری مستقل و موجودی انبار',
                '2. Independent Pricing & Inventory',
                '٢. التسعير المستقل والمخزون'
              )}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-toman" className={labelClass}>
                  {tr(
                    locale,
                    'قیمت به تومان (نمایش در نسخه فارسی)',
                    'Price in Toman (Persian store)',
                    'السعر بالتومان (النسخة الفارسية)'
                  )}
                </label>
                <input
                  id="pf-toman"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={priceToman}
                  onChange={(e) => setPriceToman(e.target.value)}
                  placeholder="18500000"
                  className={`${inputClass} tabular-nums text-start`}
                />
                <p className="mt-1 text-[11px] text-[#6B655B]">
                  {tr(
                    locale,
                    'اگر خالی بماند، در نسخه فارسی قیمت ساختگی نمایش داده نمی‌شود و ثبت سفارش متوقف است.',
                    'Leave blank if Toman price is not set yet (no auto-conversion).',
                    'اتركه فارغاً إذا لم يُحدد السعر بالتومان (بدون تحويل عملات تلقائي).'
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="pf-usd" className={labelClass}>
                  {tr(
                    locale,
                    'قیمت به دلار (نمایش در انگلیسی و عربی)',
                    'Price in USD (EN & AR store)',
                    'السعر بالدولار (الإنجليزية والعربية)'
                  )}
                </label>
                <input
                  id="pf-usd"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(e.target.value)}
                  placeholder="480"
                  className={`${inputClass} tabular-nums text-start`}
                />
                <p className="mt-1 text-[11px] text-[#6B655B]">
                  {tr(
                    locale,
                    'کاملاً مستقل از تومان ثبت می‌شود و هیچ تبدیل ارز خودکاری انجام نمی‌شود.',
                    'Saved independently from Toman with zero automatic FX conversion.',
                    'يُحفظ بشكل مستقل تماماً عن التومان بدون أي تحويل تلقائي.'
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="pf-stock" className={labelClass}>
                  {tr(locale, 'موجودی انبار (عدد)', 'Stock Quantity', 'الكمية المتوفرة')}
                </label>
                <input
                  id="pf-stock"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className={`${inputClass} tabular-nums text-start`}
                />
              </div>

              <div>
                <label htmlFor="pf-avail" className={labelClass}>
                  {tr(locale, 'وضعیت موجودی', 'Availability Status', 'حالة التوفر')}
                </label>
                <select
                  id="pf-avail"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  className={inputClass}
                >
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt[locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pf-badge" className={labelClass}>
                  {tr(locale, 'برچسب ویژه یا تخفیف‌دار', 'Badge / Highlight', 'وسم العرض')}
                </label>
                <select
                  id="pf-badge"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value as ProductBadge)}
                  className={inputClass}
                >
                  {BADGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt[locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pf-discount" className={labelClass}>
                  {tr(
                    locale,
                    'متن برچسب تخفیف (اختیاری)',
                    'Discount Label (optional)',
                    'نص وسم الخصم (اختياري)'
                  )}
                </label>
                <input
                  id="pf-discount"
                  type="text"
                  maxLength={60}
                  value={discountLabel}
                  onChange={(e) => setDiscountLabel(e.target.value)}
                  placeholder={tr(
                    locale,
                    'مثلاً: ۱۰٪ تخفیف',
                    'e.g. 10% Off',
                    'مثال: خصم ١٠٪'
                  )}
                  className={inputClass}
                />
              </div>
            </div>

            <label className="mt-2 inline-flex min-h-[42px] cursor-pointer items-center gap-3 border border-[#D6D1C6] bg-[#FFFFFF] px-4 text-[13px] font-medium text-[#141413]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#141413]"
              />
              <span>
                {tr(
                  locale,
                  'فعال و قابل نمایش در فروشگاه اصلی (در تمام زبان‌ها)',
                  'Active and visible across all storefront languages',
                  'نشط وظاهر في جميع نسخ المتجر'
                )}
              </span>
            </label>
          </section>

          {/* 3. Technical Specs */}
          <section className="space-y-4">
            <h3 className="border-b border-[#E5E1D8] pb-2.5 text-[14px] font-semibold text-[#141413]">
              {tr(locale, '۳. مشخصات فنی فرش', '3. Carpet Specifications', '٣. المواصفات الفنية للسجادة')}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pf-mat-cat" className={labelClass}>
                  {tr(locale, 'دسته جنس نخ (برای فیلتر)', 'Material Category', 'فئة الخامة')}
                </label>
                <select
                  id="pf-mat-cat"
                  value={materialCategory}
                  onChange={(e) => setMaterialCategory(e.target.value as MaterialCategory)}
                  className={inputClass}
                >
                  {MATERIAL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt[locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pf-mat-text" className={labelClass}>
                  {tr(
                    locale,
                    `جنس نخ (${LOCALE_SHORT_LABELS[langTab]})`,
                    `Yarn / Material (${LOCALE_SHORT_LABELS[langTab]})`,
                    `الخامة (${LOCALE_SHORT_LABELS[langTab]})`
                  )}
                </label>
                <input
                  id="pf-mat-text"
                  type="text"
                  dir={langTab === 'en' ? 'ltr' : 'rtl'}
                  maxLength={140}
                  value={langTab === 'fa' ? materialFa : langTab === 'en' ? materialEn : materialAr}
                  onChange={(e) => {
                    if (langTab === 'fa') setMaterialFa(e.target.value);
                    else if (langTab === 'en') setMaterialEn(e.target.value);
                    else setMaterialAr(e.target.value);
                  }}
                  placeholder={tr(
                    locale,
                    'مثلاً: ۱۰۰٪ اکریلیک هیت‌ست بایر آلمان',
                    'e.g. Pure Merino Wool',
                    'مثال: صوف طبيعي ١٠٠٪'
                  )}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pf-color" className={labelClass}>
                  {tr(
                    locale,
                    `رنگ‌بندی (${LOCALE_SHORT_LABELS[langTab]})`,
                    `Color Palette (${LOCALE_SHORT_LABELS[langTab]})`,
                    `الألوان (${LOCALE_SHORT_LABELS[langTab]})`
                  )}
                </label>
                <input
                  id="pf-color"
                  type="text"
                  dir={langTab === 'en' ? 'ltr' : 'rtl'}
                  maxLength={140}
                  value={langTab === 'fa' ? colorFa : langTab === 'en' ? colorEn : colorAr}
                  onChange={(e) => {
                    if (langTab === 'fa') setColorFa(e.target.value);
                    else if (langTab === 'en') setColorEn(e.target.value);
                    else setColorAr(e.target.value);
                  }}
                  placeholder={tr(
                    locale,
                    'مثلاً: طوسی، نقره‌ای، کرم',
                    'e.g. Ivory, Navy, Brass',
                    'مثال: رمادي، فضي، عاجي'
                  )}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pf-dims" className={labelClass}>
                  {tr(locale, 'ابعاد فرش', 'Dimensions Label', 'المقاسات')}{' '}
                  <span className="text-[#9C815D]">*</span>
                </label>
                <input
                  id="pf-dims"
                  type="text"
                  required
                  maxLength={100}
                  value={dimensionsLabel}
                  onChange={(e) => setDimensionsLabel(e.target.value)}
                  placeholder={tr(
                    locale,
                    'مثلاً: ۲۰۰×۳۰۰ سانتی‌متر',
                    '200×300 cm',
                    '٢٠٠×٣٠٠ سم'
                  )}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pf-reed" className={labelClass}>
                  {tr(locale, 'تعداد شانه', 'Reed Count (Shane)', 'عدد المشط')}
                </label>
                <input
                  id="pf-reed"
                  type="text"
                  maxLength={60}
                  value={reedCount}
                  onChange={(e) => setReedCount(e.target.value)}
                  placeholder={tr(locale, 'مثلاً: ۱۲۰۰ شانه', 'e.g. 1200', 'مثال: 1200')}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="pf-density" className={labelClass}>
                  {tr(locale, 'تراکم', 'Density', 'الكثافة')}
                </label>
                <input
                  id="pf-density"
                  type="text"
                  maxLength={60}
                  value={density}
                  onChange={(e) => setDensity(e.target.value)}
                  placeholder={tr(locale, 'مثلاً: ۳۶۰۰', 'e.g. 3600', 'مثال: 3600')}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pf-width" className={labelClass}>
                    {tr(locale, 'عرض (سانتی‌متر)', 'Width (cm)', 'العرض (سم)')}
                  </label>
                  <input
                    id="pf-width"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={widthCm}
                    onChange={(e) => setWidthCm(e.target.value)}
                    placeholder="200"
                    className={`${inputClass} tabular-nums text-start`}
                  />
                </div>
                <div>
                  <label htmlFor="pf-length" className={labelClass}>
                    {tr(locale, 'طول (سانتی‌متر)', 'Length (cm)', 'الطول (سم)')}
                  </label>
                  <input
                    id="pf-length"
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={lengthCm}
                    onChange={(e) => setLengthCm(e.target.value)}
                    placeholder="300"
                    className={`${inputClass} tabular-nums text-start`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pf-dim-cat" className={labelClass}>
                  {tr(locale, 'دسته ابعاد (برای فیلتر)', 'Dimension Category', 'فئة المقاس')}
                </label>
                <select
                  id="pf-dim-cat"
                  value={dimensionCategory}
                  onChange={(e) => setDimensionCategory(e.target.value as DimensionCategory)}
                  className={inputClass}
                >
                  {DIMENSION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt[locale]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="pf-desc" className={labelClass}>
                {tr(
                  locale,
                  `توضیحات کامل (${LOCALE_SHORT_LABELS[langTab]})`,
                  `Full Description (${LOCALE_SHORT_LABELS[langTab]})`,
                  `الوصف الكامل (${LOCALE_SHORT_LABELS[langTab]})`
                )}
              </label>
              <textarea
                id="pf-desc"
                rows={4}
                dir={langTab === 'en' ? 'ltr' : 'rtl'}
                maxLength={4000}
                value={langTab === 'fa' ? descFa : langTab === 'en' ? descEn : descAr}
                onChange={(e) => {
                  if (langTab === 'fa') setDescFa(e.target.value);
                  else if (langTab === 'en') setDescEn(e.target.value);
                  else setDescAr(e.target.value);
                }}
                placeholder={tr(
                  locale,
                  'جزئیات بافت، لطافت، محل استفاده و نکات نگهداری فرش را بنویسید...',
                  'Describe weaving details, texture, care instructions...',
                  'اكتب تفاصيل النسيج والملمس وطرق العناية بالسجادة...'
                )}
                className={`${inputClass} resize-y`}
              />
            </div>
          </section>

          {/* 4. Permanent Images (Firebase Storage) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E1D8] pb-2.5">
              <h3 className="text-[14px] font-semibold text-[#141413]">
                {tr(
                  locale,
                  `۴. تصاویر فرش (${images.length}/${MAX_PRODUCT_IMAGES})`,
                  `4. Carpet Images (${images.length}/${MAX_PRODUCT_IMAGES})`,
                  `٤. صور السجادة (${images.length}/${MAX_PRODUCT_IMAGES})`
                )}
              </h3>
              <button
                type="button"
                disabled={uploading || images.length >= MAX_PRODUCT_IMAGES}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#FFFFFF] px-4 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6] disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>{tr(locale, 'افزودن تصویر', 'Upload Images', 'رفع صور')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleUploadFiles(e)}
                className="hidden"
              />
              <input
                ref={replaceInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleReplaceFile(e)}
                className="hidden"
              />
            </div>

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-2 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[12px] text-[#7A3530]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {images.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-[#BFB8AA] bg-[#FFFFFF] px-6 py-10 text-center transition-colors hover:border-[#9C815D]"
              >
                <Upload className="h-6 w-6 text-[#7B6343]" strokeWidth={1.5} />
                <p className="text-[13px] font-medium text-[#141413]">
                  {tr(
                    locale,
                    'برای بارگذاری تصویر اصلی و تصاویر بیشتر کلیک کنید',
                    'Click to upload primary and gallery images',
                    'انقر لرفع الصورة الرئيسية وصور المعرض'
                  )}
                </p>
                <p className="text-[11px] text-[#6B655B]">
                  JPG, PNG, WEBP ·{' '}
                  {tr(
                    locale,
                    'حداکثر ۵ مگابایت · ذخیره دائمی در Firebase Storage',
                    'Max 5 MB · Saved in Firebase Storage',
                    'بحد أقصى 5 ميجابايت · محفوظة في Firebase Storage'
                  )}
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {images.map((img, idx) => {
                  const MovePrevIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
                  const MoveNextIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;
                  return (
                    <div
                      key={img.id}
                      className={`flex flex-col overflow-hidden border bg-[#FFFFFF] ${
                        img.isPrimary ? 'border-[#9C815D]' : 'border-[#D6D1C6]'
                      }`}
                    >
                      <div className="relative aspect-[4/5] w-full bg-[#ECE9E2]">
                        <img
                          src={img.url}
                          alt={img.alt || nameEn || sku || 'Carpet preview'}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-col gap-2 p-2.5">
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span
                            className={
                              img.isPrimary ? 'font-semibold text-[#7B6343]' : 'text-[#6B655B]'
                            }
                          >
                            {img.isPrimary
                              ? tr(locale, 'تصویر اصلی', 'Primary', 'الصورة الرئيسية')
                              : tr(
                                  locale,
                                  `تصویر ${idx + 1}`,
                                  `Image ${idx + 1}`,
                                  `صورة ${idx + 1}`
                                )}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveImage(idx, -1)}
                              disabled={idx === 0}
                              aria-label={tr(locale, 'جابه‌جایی به قبل', 'Move earlier', 'نقل للأمام')}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413] disabled:opacity-30"
                            >
                              <MovePrevIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveImage(idx, 1)}
                              disabled={idx === images.length - 1}
                              aria-label={tr(locale, 'جابه‌جایی به بعد', 'Move later', 'نقل للخلف')}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413] disabled:opacity-30"
                            >
                              <MoveNextIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {!img.isPrimary && (
                            <button
                              type="button"
                              onClick={() => setPrimaryImage(idx)}
                              className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 border border-[#D6D1C6] px-2 text-[11px] text-[#141413] hover:border-[#9C815D]"
                            >
                              <Star className="h-3 w-3" />
                              <span>{tr(locale, 'اصلی', 'Primary', 'رئيسية')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={uploading}
                            onClick={() => {
                              setReplacingIndex(idx);
                              replaceInputRef.current?.click();
                            }}
                            aria-label={tr(locale, 'جایگزینی تصویر', 'Replace image', 'استبدال الصورة')}
                            className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 border border-[#D6D1C6] px-2 text-[11px] text-[#141413] hover:border-[#141413] disabled:opacity-40"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>{tr(locale, 'جایگزین', 'Replace', 'استبدال')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            aria-label={tr(locale, 'حذف تصویر', 'Remove image', 'حذف الصورة')}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t border-[#D6D1C6] bg-[#FAF9F6] py-4">
            <button
              type="button"
              onClick={handleCancelOrClose}
              disabled={saving}
              className="min-h-[44px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-6 text-[13px] font-medium text-[#141413] hover:border-[#141413] disabled:opacity-50"
            >
              {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-8 text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {saving
                  ? tr(locale, 'در حال ذخیره...', 'Saving...', 'جارٍ الحفظ...')
                  : editingProduct
                    ? tr(locale, 'ذخیره تغییرات', 'Save Changes', 'حفظ التغييرات')
                    : tr(locale, 'ثبت فرش در فروشگاه', 'Publish Carpet', 'نشر السجادة')}
              </span>
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
