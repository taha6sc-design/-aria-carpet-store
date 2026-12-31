import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Languages,
  Loader2,
  X,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import {
  normalizeProductImageList,
  useProductImageUpload,
} from '../../hooks/useProductImageUpload';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { formatAdminFirestoreError } from '../../lib/firebase';
import {
  buildProductDocId,
  inferDimensionCategory,
  productsService,
} from '../../services/productsService';
import {
  translationService,
  TranslationServiceError,
} from '../../services/translationService';
import type {
  AvailabilityStatus,
  Category,
  DimensionCategory,
  MaterialCategory,
  Product,
  ProductBadge,
} from '../../types/commerce';
import {
  ALL_LOCALES,
  evaluateProductTranslation,
  formatIssueReason,
  getStringTranslationState,
  LOCALE_SHORT_LABELS,
  tr,
  type FieldTranslationState,
} from '../../utils/localization';
import { ProductImageUploader } from './ProductImageUploader';
import { TranslationStatusBadge } from './TranslationStatusBadge';

interface ProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  categories?: Category[];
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


function formatTranslationError(err: unknown, locale: Locale): string {
  if (err instanceof TranslationServiceError) {
    switch (err.code) {
      case 'TRANSLATION_NOT_CONFIGURED':
        return tr(
          locale,
          'ترجمه خودکار در سرور فعال نیست (متغیر GEMINI_API_KEY تنظیم نشده). ذخیره محصول متوقف شد؛ برای ثبت دستی می‌توانید گزینه ترجمه خودکار را خاموش کنید.',
          'Auto-translation is not configured on the server (missing GEMINI_API_KEY). Product save was aborted. Disable Auto-Translate to save manually.',
          'الترجمة التلقائية غير مفعّلة على الخادم (GEMINI_API_KEY غير مضبوط). أُوقف الحفظ؛ يمكنك إيقاف الترجمة التلقائية للحفظ يدوياً.'
        );
      case 'AUTH_REQUIRED':
      case 'AUTH_FORBIDDEN':
        return tr(
          locale,
          'احراز هویت مدیر برای ترجمه خودکار نامعتبر است. ذخیره محصول متوقف شد؛ لطفاً دوباره وارد حساب مدیر شوید.',
          'Admin authentication failed for auto-translation. Product save was aborted; please sign in again.',
          'تعذر التحقق من صلاحية المدير للترجمة التلقائية. أُوقف الحفظ؛ يرجى تسجيل الدخول مجدداً.'
        );
      case 'TRANSLATION_QUOTA_EXCEEDED':
      case 'TRANSLATION_RATE_LIMITED':
        return tr(
          locale,
          'سهمیه یا محدودیت نرخ سرویس ترجمه موقتاً تکمیل شده است. ذخیره محصول متوقف شد؛ کمی بعد دوباره تلاش کنید یا ترجمه خودکار را خاموش کنید.',
          'Translation quota or rate limit was reached. Product save was aborted; retry shortly or disable Auto-Translate.',
          'تم بلوغ حد طلبات خدمة الترجمة مؤقتاً. أُوقف الحفظ؛ أعد المحاولة لاحقاً أو أوقف الترجمة التلقائية.'
        );
      case 'TRANSLATION_UNAVAILABLE':
        return tr(
          locale,
          'سرویس ترجمه Gemini موقتاً شلوغ یا در دسترس نیست. اطلاعات محصول حذف نشده است؛ چند لحظه بعد دوباره ترجمه را اجرا کنید.',
          'Gemini translation is temporarily busy or unavailable. Your product information has not been removed; please retry in a moment.',
          'خدمة ترجمة Gemini مشغولة مؤقتاً أو غير متاحة. لم تُحذف بيانات المنتج؛ يرجى إعادة المحاولة بعد قليل.'
        );
      case 'TRANSLATION_AUTH_FAILED':
        return tr(
          locale,
          'کلید سرویس ترجمه در سرور پذیرفته نشد. ذخیره محصول متوقف شد؛ تنظیمات سرور را بررسی کنید.',
          'Translation API credentials were rejected by the upstream service. Product save was aborted; check server settings.',
          'تم رفض بيانات اعتماد خدمة الترجمة على الخادم. أُوقف الحفظ؛ يرجى مراجعة إعدادات الخادم.'
        );
      case 'TRANSLATION_TIMEOUT':
      case 'TRANSLATION_NETWORK_ERROR':
        return tr(
          locale,
          'ارتباط با سرویس ترجمه خودکار برقرار نشد یا زمان آن به پایان رسید. ذخیره محصول متوقف شد؛ اتصال را بررسی و دوباره تلاش کنید.',
          'Could not reach the translation service or the request timed out. Product save was aborted; please retry.',
          'تعذر الاتصال بخدمة الترجمة أو انتهت المهلة. أُوقف الحفظ؛ يرجى إعادة المحاولة.'
        );
      case 'TRANSLATION_INVALID_OUTPUT':
      case 'TRANSLATION_EMPTY_OUTPUT':
        return tr(
          locale,
          'پاسخ ترجمه خودکار کامل یا معتبر نبود. برای جلوگیری از ذخیره متن ناقص، ثبت محصول متوقف شد؛ دوباره تلاش کنید یا ترجمه خودکار را خاموش کنید.',
          'Auto-translation returned incomplete or invalid output. Product save was aborted to prevent partial translations; retry or disable Auto-Translate.',
          'أعادت الترجمة التلقائية نتيجة غير مكتملة أو غير صالحة. أُوقف الحفظ لتجنب النصوص الناقصة؛ أعد المحاولة أو أوقف الترجمة التلقائية.'
        );
      default:
        return tr(
          locale,
          'ترجمه خودکار با خطا مواجه شد و ذخیره محصول متوقف گردید. دوباره تلاش کنید یا گزینه ترجمه خودکار را خاموش کنید.',
          'Auto-translation failed and product save was aborted. Please retry or disable Auto-Translate.',
          'فشلت الترجمة التلقائية وأُوقف حفظ المنتج. يرجى المحاولة مجدداً أو إيقاف الترجمة التلقائية.'
        );
    }
  }
  return tr(
    locale,
    'ترجمه خودکار با خطای غیرمنتظره مواجه شد و ذخیره محصول متوقف گردید.',
    'Unexpected auto-translation error occurred. Product save was aborted.',
    'حدث خطأ غير متوقع في الترجمة التلقائية وأُوقف حفظ المنتج.'
  );
}

export function ProductFormModal({
  isOpen,
  editingProduct,
  existingProducts,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { locale, dir } = useLocale();

  const modalRef = useRef<HTMLElement | null>(null);
  const initializedSessionRef = useRef<string | null>(null);
  const initialSnapshotRef = useRef<string>('');

  const [draftProductId, setDraftProductId] = useState('');
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [langTab, setLangTab] = useState<'fa' | 'en' | 'ar'>('fa');

  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [sku, setSku] = useState('');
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

  const [translating, setTranslating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const altFallbackRef = useRef('');
  altFallbackRef.current = nameFa.trim() || nameEn.trim() || sku.trim();

  const imageUpload = useProductImageUpload({
    productId: draftProductId,
    locale,
    getAltText: useCallback(() => altFallbackRef.current, []),
  });

  const isUploading = imageUpload.isUploading;
  const isBusy = saving || translating || isUploading;
  const effectiveLangTab: 'fa' | 'en' | 'ar' = autoTranslate ? 'fa' : langTab;

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        nameFa,
        nameEn,
        nameAr,
        sku,
        descFa,
        descEn,
        descAr,
        materialFa,
        materialEn,
        materialAr,
        materialCategory,
        colorFa,
        colorEn,
        colorAr,
        pattern,
        reedCount,
        density,
        dimensionsLabel,
        widthCm,
        lengthCm,
        dimensionCategory,
        priceToman,
        priceUsd,
        stockQuantity,
        availability,
        isActive,
        badge,
        discountLabel,
      }),
    [
      nameFa,
      nameEn,
      nameAr,
      sku,
      descFa,
      descEn,
      descAr,
      materialFa,
      materialEn,
      materialAr,
      materialCategory,
      colorFa,
      colorEn,
      colorAr,
      pattern,
      reedCount,
      density,
      dimensionsLabel,
      widthCm,
      lengthCm,
      dimensionCategory,
      priceToman,
      priceUsd,
      stockQuantity,
      availability,
      isActive,
      badge,
      discountLabel,
    ]
  );

  const isDirty =
    imageUpload.dirty ||
    (initialSnapshotRef.current !== '' && currentSnapshot !== initialSnapshotRef.current);

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const performDiscardAndClose = useCallback(() => {
    imageUpload.discardSessionUploads();
    setConfirmDiscard(false);
    onClose();
  }, [imageUpload, onClose]);

  const handleCancelOrClose = useCallback(() => {
    if (saving || translating || imageUpload.isUploading) return;
    if (isDirtyRef.current) {
      setConfirmDiscard(true);
      return;
    }
    imageUpload.discardSessionUploads();
    setConfirmDiscard(false);
    onClose();
  }, [saving, translating, imageUpload, onClose]);

  useDrawerA11y({
    isOpen,
    onClose: handleCancelOrClose,
    containerRef: modalRef,
    initialFocusRef: modalRef,
  });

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
    effectiveLangTab === 'fa' ? nameFa : effectiveLangTab === 'en' ? nameEn : nameAr,
    effectiveLangTab
  );

  const resetUploadSessionRef = useRef(imageUpload.resetForSession);
  resetUploadSessionRef.current = imageUpload.resetForSession;

  useEffect(() => {
    if (!isOpen) {
      initializedSessionRef.current = null;
      initialSnapshotRef.current = '';
      setConfirmDiscard(false);
      return;
    }

    const sessionKey = editingProduct ? `edit:${editingProduct.id}` : 'new';
    if (initializedSessionRef.current === sessionKey) {
      return;
    }
    initializedSessionRef.current = sessionKey;

    setError(null);
    setConfirmDiscard(false);
    setTranslating(false);
    setAutoTranslate(true);
    setLangTab('fa');

    if (editingProduct) {
      const nextWidth = editingProduct.widthCm ? String(editingProduct.widthCm) : '';
      const nextLength = editingProduct.lengthCm ? String(editingProduct.lengthCm) : '';
      const nextToman = editingProduct.priceToman > 0 ? String(editingProduct.priceToman) : '';
      const nextUsd = editingProduct.priceUsd > 0 ? String(editingProduct.priceUsd) : '';
      const nextStock = String(editingProduct.stockQuantity);
      const nextBadge = editingProduct.badge || (editingProduct.featured ? 'featured' : 'none');

      setDraftProductId(editingProduct.id);
      setNameFa(editingProduct.name.fa);
      setNameEn(editingProduct.name.en);
      setNameAr(editingProduct.name.ar);
      setSku(editingProduct.sku);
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
      setWidthCm(nextWidth);
      setLengthCm(nextLength);
      setDimensionCategory(editingProduct.dimensionCategory);
      setPriceToman(nextToman);
      setPriceUsd(nextUsd);
      setStockQuantity(nextStock);
      setAvailability(editingProduct.availability);
      setIsActive(editingProduct.isActive);
      setBadge(nextBadge);
      setDiscountLabel(editingProduct.discountLabel);

      initialSnapshotRef.current = JSON.stringify({
        nameFa: editingProduct.name.fa,
        nameEn: editingProduct.name.en,
        nameAr: editingProduct.name.ar,
        sku: editingProduct.sku,
        descFa: editingProduct.description.fa,
        descEn: editingProduct.description.en,
        descAr: editingProduct.description.ar,
        materialFa: editingProduct.material.fa,
        materialEn: editingProduct.material.en,
        materialAr: editingProduct.material.ar,
        materialCategory: editingProduct.materialCategory,
        colorFa: editingProduct.color.fa,
        colorEn: editingProduct.color.en,
        colorAr: editingProduct.color.ar,
        pattern: editingProduct.pattern,
        reedCount: editingProduct.reedCount,
        density: editingProduct.density,
        dimensionsLabel: editingProduct.dimensionsLabel,
        widthCm: nextWidth,
        lengthCm: nextLength,
        dimensionCategory: editingProduct.dimensionCategory,
        priceToman: nextToman,
        priceUsd: nextUsd,
        stockQuantity: nextStock,
        availability: editingProduct.availability,
        isActive: editingProduct.isActive,
        badge: nextBadge,
        discountLabel: editingProduct.discountLabel,
      });

      resetUploadSessionRef.current(editingProduct.images, editingProduct.id);
    } else {
      const nextId = buildProductDocId();
      setDraftProductId(nextId);
      setNameFa('');
      setNameEn('');
      setNameAr('');
      setSku('');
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

      initialSnapshotRef.current = JSON.stringify({
        nameFa: '',
        nameEn: '',
        nameAr: '',
        sku: '',
        descFa: '',
        descEn: '',
        descAr: '',
        materialFa: '',
        materialEn: '',
        materialAr: '',
        materialCategory: 'wool',
        colorFa: '',
        colorEn: '',
        colorAr: '',
        pattern: '',
        reedCount: '',
        density: '',
        dimensionsLabel: '',
        widthCm: '',
        lengthCm: '',
        dimensionCategory: 'medium',
        priceToman: '',
        priceUsd: '',
        stockQuantity: '1',
        availability: 'in_stock',
        isActive: true,
        badge: 'none',
        discountLabel: '',
      });

      resetUploadSessionRef.current([], nextId);
    }
  }, [isOpen, editingProduct]);


  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || translating || isUploading) return;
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
    const normalizedImages = normalizeProductImageList(imageUpload.images);
    const primaryImg = normalizedImages[0];

    let nextName = { fa: nameFa.trim(), en: nameEn.trim(), ar: nameAr.trim() };
    let nextDesc = { fa: descFa.trim(), en: descEn.trim(), ar: descAr.trim() };
    let nextMaterial = { fa: materialFa.trim(), en: materialEn.trim(), ar: materialAr.trim() };
    let nextColor = { fa: colorFa.trim(), en: colorEn.trim(), ar: colorAr.trim() };

    if (autoTranslate) {
      setTranslating(true);
      try {
        const translated = await translationService.translateProductFromFa({
          name: nextName.fa,
          description: nextDesc.fa,
          material: nextMaterial.fa,
          color: nextColor.fa,
        });
        nextName = { fa: nextName.fa, en: translated.name.en, ar: translated.name.ar };
        nextDesc = { fa: nextDesc.fa, en: translated.description.en, ar: translated.description.ar };
        nextMaterial = { fa: nextMaterial.fa, en: translated.material.en, ar: translated.material.ar };
        nextColor = { fa: nextColor.fa, en: translated.color.en, ar: translated.color.ar };
        setNameEn(nextName.en);
        setNameAr(nextName.ar);
        setDescEn(nextDesc.en);
        setDescAr(nextDesc.ar);
        setMaterialEn(nextMaterial.en);
        setMaterialAr(nextMaterial.ar);
        setColorEn(nextColor.en);
        setColorAr(nextColor.ar);
      } catch (err) {
        setError(formatTranslationError(err, locale));
        setTranslating(false);
        return;
      }
      setTranslating(false);
    }

    setSaving(true);
    try {
      const input = {
        sku: sku.trim(),
        name: nextName,
        description: nextDesc,
        mainImageUrl: primaryImg?.url ?? '',
        images: normalizedImages,
        material: nextMaterial,
        materialCategory,
        color: nextColor,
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

      await imageUpload.commitSession();
      setConfirmDiscard(false);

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
            disabled={isBusy}
            aria-label={tr(locale, 'بستن', 'Close', 'إغلاق')}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] text-[#141413] hover:border-[#141413] disabled:opacity-50"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 space-y-8 p-6 sm:p-8">
          {/* Auto-Translate Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-4 border border-[#D6D1C6] bg-[#FFFFFF] p-4">
            <div className="flex min-w-0 items-start gap-3">
              <Languages className="mt-0.5 h-5 w-5 shrink-0 text-[#7B6343]" strokeWidth={1.6} aria-hidden="true" />
              <div className="min-w-0">
                <span className="block text-[13px] font-semibold text-[#141413]">
                  {tr(
                    locale,
                    'ترجمه خودکار (EN و AR)',
                    'Auto-Translate (EN & AR)',
                    'الترجمة التلقائية (EN و AR)'
                  )}
                </span>
                <p className="mt-0.5 text-[11px] leading-[1.6] text-[#6B655B]">
                  {autoTranslate
                    ? tr(
                        locale,
                        'فقط متن‌های فارسی وارد می‌شوند و هنگام ثبت محصول به انگلیسی و عربی ترجمه خواهند شد. قیمت تومان و دلار کاملاً مستقل می‌مانند.',
                        'Only Persian (FA) copy is required and will be translated to EN and AR on submit. Toman and USD pricing remain independent.',
                        'يُطلب النص الفارسي فقط وتُترجم الحقول إلى الإنجليزية والعربية عند الحفظ. يظل سعرا التومان والدولار مستقلين تماماً.'
                      )
                    : tr(
                        locale,
                        'ترجمه خودکار خاموش است. می‌توانید متن‌های فارسی، انگلیسی و عربی را به‌صورت دستی وارد یا ویرایش کنید.',
                        'Auto-translate is off. Enter or edit FA, EN, and AR copy manually.',
                        'الترجمة التلقائية متوقفة. يمكنك إدخال أو تعديل النصوص الفارسية والإنجليزية والعربية يدوياً.'
                      )}
                </p>
              </div>
            </div>
            <button
              id="pf-auto-translate"
              type="button"
              role="switch"
              aria-checked={autoTranslate}
              aria-label={tr(
                locale,
                'ترجمه خودکار (EN و AR)',
                'Auto-Translate (EN & AR)',
                'الترجمة التلقائية (EN و AR)'
              )}
              disabled={saving || translating}
              onClick={() => {
                setAutoTranslate((prev) => {
                  const next = !prev;
                  if (next) setLangTab('fa');
                  return next;
                });
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center border transition-colors disabled:opacity-50 ${
                autoTranslate
                  ? 'border-[#141413] bg-[#141413]'
                  : 'border-[#BFB8AA] bg-[#ECE9E2]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 bg-[#FFFFFF] transition-transform ${
                  autoTranslate
                    ? dir === 'rtl'
                      ? '-translate-x-6'
                      : 'translate-x-6'
                    : dir === 'rtl'
                      ? '-translate-x-1'
                      : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Live Trilingual Sync Summary (manual mode only) */}
          {!autoTranslate && (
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
          )}

          {/* 1. Core Identity */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E1D8] pb-2.5">
              <h3 className="text-[14px] font-semibold text-[#141413]">
                {tr(
                  locale,
                  '۱. اطلاعات پایه',
                  '1. Basic Information',
                  '١. المعلومات الأساسية'
                )}
              </h3>
              {!autoTranslate && (
                <div className="flex items-center gap-1 bg-[#ECE9E2] p-0.5">
                  {ALL_LOCALES.map((code) => {
                    const st = translationReport.localeStates[code];
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setLangTab(code)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-1 text-[11px] font-medium transition-colors ${
                          effectiveLangTab === code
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
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {effectiveLangTab === 'fa' && (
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
              {effectiveLangTab === 'en' && (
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
              {effectiveLangTab === 'ar' && (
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
                    `جنس نخ (${LOCALE_SHORT_LABELS[effectiveLangTab]})`,
                    `Yarn / Material (${LOCALE_SHORT_LABELS[effectiveLangTab]})`,
                    `الخامة (${LOCALE_SHORT_LABELS[effectiveLangTab]})`
                  )}
                </label>
                <input
                  id="pf-mat-text"
                  type="text"
                  dir={effectiveLangTab === 'en' ? 'ltr' : 'rtl'}
                  maxLength={140}
                  value={
                    effectiveLangTab === 'fa'
                      ? materialFa
                      : effectiveLangTab === 'en'
                        ? materialEn
                        : materialAr
                  }
                  onChange={(e) => {
                    if (effectiveLangTab === 'fa') setMaterialFa(e.target.value);
                    else if (effectiveLangTab === 'en') setMaterialEn(e.target.value);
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
                    `رنگ‌بندی (${LOCALE_SHORT_LABELS[effectiveLangTab]})`,
                    `Color Palette (${LOCALE_SHORT_LABELS[effectiveLangTab]})`,
                    `الألوان (${LOCALE_SHORT_LABELS[effectiveLangTab]})`
                  )}
                </label>
                <input
                  id="pf-color"
                  type="text"
                  dir={effectiveLangTab === 'en' ? 'ltr' : 'rtl'}
                  maxLength={140}
                  value={
                    effectiveLangTab === 'fa'
                      ? colorFa
                      : effectiveLangTab === 'en'
                        ? colorEn
                        : colorAr
                  }
                  onChange={(e) => {
                    if (effectiveLangTab === 'fa') setColorFa(e.target.value);
                    else if (effectiveLangTab === 'en') setColorEn(e.target.value);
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
                  `توضیحات کامل (${LOCALE_SHORT_LABELS[effectiveLangTab]})`,
                  `Full Description (${LOCALE_SHORT_LABELS[effectiveLangTab]})`,
                  `الوصف الكامل (${LOCALE_SHORT_LABELS[effectiveLangTab]})`
                )}
              </label>
              <textarea
                id="pf-desc"
                rows={4}
                dir={effectiveLangTab === 'en' ? 'ltr' : 'rtl'}
                maxLength={4000}
                value={
                  effectiveLangTab === 'fa'
                    ? descFa
                    : effectiveLangTab === 'en'
                      ? descEn
                      : descAr
                }
                onChange={(e) => {
                  if (effectiveLangTab === 'fa') setDescFa(e.target.value);
                  else if (effectiveLangTab === 'en') setDescEn(e.target.value);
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

          {/* 4. Permanent Images (Firebase Storage with WebP optimization, progress & retry) */}
          <ProductImageUploader
            images={imageUpload.images}
            queue={imageUpload.queue}
            isUploading={imageUpload.isUploading}
            disabled={saving || translating}
            bannerError={imageUpload.bannerError}
            altFallback={nameFa || nameEn || sku}
            onSelectFiles={imageUpload.enqueueFiles}
            onReplaceFile={imageUpload.replaceAt}
            onRetryItem={imageUpload.retryItem}
            onDismissItem={imageUpload.dismissItem}
            onReorder={imageUpload.reorderImages}
            onMove={imageUpload.moveImage}
            onSetPrimary={imageUpload.setPrimaryImage}
            onRemove={imageUpload.removeImage}
            onClearError={imageUpload.clearBannerError}
          />

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {confirmDiscard && (
            <div
              role="alertdialog"
              aria-label={tr(locale, 'تأیید انصراف', 'Confirm discard', 'تأكيد التجاهل')}
              className="flex flex-wrap items-center justify-between gap-3 border border-[#D4C7B2] bg-[#F7F1E6] px-4 py-3 text-[12px] text-[#5E492D]"
            >
              <span>
                {tr(
                  locale,
                  'تغییرات ذخیره‌نشده دارید. آیا از بستن فرم و حذف تصاویر آپلودشده این نشست مطمئن هستید؟',
                  'You have unsaved changes. Discard them and clean up newly uploaded images?',
                  'لديك تغييرات غير محفوظة. هل تريد إغلاق النموذج وتنظيف الصور المرفوعة في هذه الجلسة؟'
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="min-h-[36px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#141413] hover:border-[#141413]"
                >
                  {tr(locale, 'ادامه ویرایش', 'Keep editing', 'متابعة التعديل')}
                </button>
                <button
                  type="button"
                  onClick={performDiscardAndClose}
                  className="min-h-[36px] cursor-pointer border border-[#7A3530] bg-[#7A3530] px-3 text-[12px] font-medium text-[#FAF9F6]"
                >
                  {tr(locale, 'بله، انصراف', 'Discard', 'نعم، تجاهل')}
                </button>
              </div>
            </div>
          )}

          {/* Footer Buttons & Save State Indicator */}
          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[#D6D1C6] bg-[#FAF9F6] py-4">
            <div className="text-[12px] text-[#58554F]">
              {isUploading ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#7B6343]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>
                    {tr(
                      locale,
                      `در حال آپلود تصاویر (${imageUpload.averageProgress}%)...`,
                      `Uploading images (${imageUpload.averageProgress}%)...`,
                      `جارٍ رفع الصور (${imageUpload.averageProgress}%)...`
                    )}
                  </span>
                </span>
              ) : isDirty ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#7B6343]">
                  <span className="inline-block h-2 w-2 bg-[#9C815D]" aria-hidden="true" />
                  <span>
                    {tr(locale, 'تغییرات ذخیره‌نشده', 'Unsaved changes', 'تغييرات غير محفوظة')}
                  </span>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCancelOrClose}
                disabled={isBusy}
                className="min-h-[44px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-6 text-[13px] font-medium text-[#141413] hover:border-[#141413] disabled:opacity-50"
              >
                {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-8 text-[13px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-60"
              >
                {(saving || translating || isUploading) && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {translating
                    ? tr(locale, 'در حال ترجمه خودکار...', 'Auto-translating...', 'جارٍ الترجمة التلقائية...')
                    : saving
                      ? tr(locale, 'در حال ذخیره...', 'Saving...', 'جارٍ الحفظ...')
                      : isUploading
                        ? tr(
                            locale,
                            `در حال آپلود (${imageUpload.averageProgress}%)...`,
                            `Uploading (${imageUpload.averageProgress}%)...`,
                            `جارٍ الرفع (${imageUpload.averageProgress}%)...`
                          )
                        : editingProduct
                          ? tr(locale, 'ذخیره تغییرات', 'Save Changes', 'حفظ التغييرات')
                          : tr(locale, 'ثبت فرش در فروشگاه', 'Publish Carpet', 'نشر السجادة')}
                </span>
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
