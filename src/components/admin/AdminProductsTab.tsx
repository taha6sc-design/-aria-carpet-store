import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImageOff,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { formatAdminFirestoreError } from '../../lib/firebase';
import { productsService } from '../../services/productsService';
import type { Category, Product } from '../../types/commerce';
import {
  formatDateTime,
  formatNumber,
  formatToman,
  formatUsd,
} from '../../utils/format';
import {
  evaluateProductTranslation,
  formatIssueReason,
  getAdminReferenceText,
  tr,
  TRANSLATION_STATUS_LABELS,
  type TranslationStatus,
} from '../../utils/localization';
import { navigateTo } from '../../utils/router';
import { ProductFormModal } from './ProductFormModal';
import { TranslationStatusBadge } from './TranslationStatusBadge';

interface AdminProductsTabProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onCatalogChanged: () => Promise<void>;
}

type AdminSortKey = 'newest' | 'oldest' | 'toman_asc' | 'toman_desc' | 'usd_asc' | 'usd_desc';

export function AdminProductsTab({
  products,
  categories,
  loading,
  error,
  onRefresh,
  onCatalogChanged,
}: AdminProductsTabProps) {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [translationFilter, setTranslationFilter] = useState<'all' | TranslationStatus>('all');
  const [sortBy, setSortBy] = useState<AdminSortKey>('newest');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const detailDialogRef = useRef<HTMLDivElement | null>(null);
  const deleteDialogRef = useRef<HTMLDivElement | null>(null);
  const deleteCancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseDetail = useCallback(() => {
    setDetailProduct(null);
  }, []);

  const handleCloseDelete = useCallback(() => {
    if (busyId) return;
    setDeleteTarget(null);
  }, [busyId]);

  useDrawerA11y({
    isOpen: Boolean(detailProduct),
    onClose: handleCloseDetail,
    containerRef: detailDialogRef,
    initialFocusRef: detailDialogRef,
  });

  useDrawerA11y({
    isOpen: Boolean(deleteTarget),
    onClose: handleCloseDelete,
    containerRef: deleteDialogRef,
    initialFocusRef: deleteCancelBtnRef,
  });

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const reportByProductId = useMemo(
    () => new Map(products.map((p) => [p.id, evaluateProductTranslation(p)])),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (statusFilter === 'active' && !p.isActive) return false;
      if (statusFilter === 'inactive' && p.isActive) return false;
      if (translationFilter !== 'all') {
        const rep = reportByProductId.get(p.id);
        if (!rep || rep.status !== translationFilter) return false;
      }
      if (
        categoryFilter !== 'all' &&
        p.categoryId !== categoryFilter &&
        p.subcategoryId !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return [
        p.sku,
        p.name.fa,
        p.name.en,
        p.name.ar,
        p.pattern,
        p.reedCount,
        p.dimensionsLabel,
      ].some((txt) => txt.toLowerCase().includes(q));
    });

    list.sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === 'toman_asc') return a.priceToman - b.priceToman;
      if (sortBy === 'toman_desc') return b.priceToman - a.priceToman;
      if (sortBy === 'usd_asc') return a.priceUsd - b.priceUsd;
      if (sortBy === 'usd_desc') return b.priceUsd - a.priceUsd;
      return b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [products, search, categoryFilter, statusFilter, translationFilter, sortBy, reportByProductId]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3500);
  };

  const getCategoryLabel = (product: Product): string => {
    const main = categoryMap.get(product.categoryId);
    const sub = product.subcategoryId ? categoryMap.get(product.subcategoryId) : undefined;
    if (main && sub) {
      return `${getAdminReferenceText(main.name, locale, main.slug)} / ${getAdminReferenceText(sub.name, locale, sub.slug)}`;
    }
    if (main) return getAdminReferenceText(main.name, locale, main.slug);
    return '—';
  };

  const handleToggleActive = async (product: Product) => {
    setBusyId(product.id);
    try {
      await productsService.setActive(product, !product.isActive);
      await Promise.all([onRefresh(), onCatalogChanged()]);
      showToast(
        'ok',
        !product.isActive
          ? tr(locale, 'فرش دوباره فعال شد.', 'Carpet re-activated.', 'تم إعادة تفعيل السجادة.')
          : tr(locale, 'فرش موقتاً غیرفعال شد.', 'Carpet temporarily deactivated.', 'تم إيقاف السجادة مؤقتاً.')
      );
    } catch (err) {
      showToast(
        'err',
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در تغییر وضعیت نمایش فرش.',
            'Failed to update product visibility.',
            'تعذر تحديث حالة ظهور السجادة.'
          )
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await productsService.remove(deleteTarget);
      setDeleteTarget(null);
      await Promise.all([onRefresh(), onCatalogChanged()]);
      showToast(
        'ok',
        tr(
          locale,
          'فرش حذف شد. سوابق سفارش‌های قدیمی حفظ می‌شوند.',
          'Carpet removed. Historical order snapshots remain intact.',
          'تم حذف السجادة مع الاحتفاظ بسجلات الطلبات السابقة.'
        )
      );
    } catch (err) {
      showToast(
        'err',
        formatAdminFirestoreError(
          err,
          locale,
          tr(locale, 'خطا در حذف فرش.', 'Failed to delete carpet.', 'تعذر حذف السجادة.')
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseForm = useCallback(() => {
    setFormOpen(false);
  }, []);

  const handleSaved = async (_product: Product, isNew: boolean) => {
    await Promise.all([onRefresh(), onCatalogChanged()]);
    showToast(
      'ok',
      isNew
        ? tr(
            locale,
            'فرش جدید با موفقیت در Firestore ثبت شد.',
            'New carpet saved to Firestore.',
            'تم حفظ السجادة الجديدة في Firestore.'
          )
        : tr(
            locale,
            'تغییرات فرش در Firestore ذخیره شد.',
            'Carpet changes saved to Firestore.',
            'تم حفظ تعديلات السجادة في Firestore.'
          )
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Action Strip */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[20px] font-semibold text-[#141413]">
            {tr(locale, 'مدیریت فرش‌ها', 'Carpet Management', 'إدارة السجاد')}
          </h2>
          <p className="mt-1 text-[13px] text-[#58554F]">
            {tr(
              locale,
              'متصل به Firestore و Firebase Storage — قیمت تومان و دلار مستقل مدیریت می‌شوند و وضعیت ترجمه سه‌زبانه بررسی می‌شود.',
              'Connected to Firestore & Firebase Storage with independent Toman/USD pricing and trilingual sync checks.',
              'متصل بـ Firestore و Firebase Storage مع تسعير مستقل بالتومان والدولار وفحص المزامنة ثلاثية اللغات.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-5 text-[13px] font-medium whitespace-nowrap text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.8} />
          <span>{tr(locale, 'افزودن فرش جدید', 'Add New Carpet', 'إضافة سجادة جديدة')}</span>
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 border px-4 py-3 text-[13px] ${
            toast.type === 'ok'
              ? 'border-[#B9CBBF] bg-[#F2F7F3] text-[#29432F]'
              : 'border-[#D8B9B6] bg-[#FAF4F3] text-[#7A3530]'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {error && products.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 border border-[#D8B9B6] bg-[#FAF4F3] px-4 py-3 text-[13px] text-[#7A3530]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#7A3530] bg-[#FAF9F6] px-3 text-[12px] font-medium text-[#7A3530] hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{tr(locale, 'تلاش مجدد', 'Retry', 'إعادة المحاولة')}</span>
          </button>
        </div>
      )}

      {/* Search, Filters, Sort & View Toggle */}
      <div className="flex flex-col gap-3 border-y border-[#D6D1C6] py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#6B655B]"
            strokeWidth={1.6}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr(
              locale,
              'جست‌وجو نام، کد، طرح یا شانه...',
              'Search name, SKU, pattern...',
              'البحث بالاسم، الرمز، النقشة أو المشط...'
            )}
            className="min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] py-2 ps-10 pe-3 text-[13px] text-[#141413] placeholder:text-[#8A8377] focus:border-[#9C815D] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={tr(locale, 'فیلتر دسته‌بندی', 'Filter by category', 'تصفية حسب الفئة')}
            className="min-h-[42px] border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
          >
            <option value="all">{tr(locale, 'همه دسته‌ها', 'All categories', 'جميع الفئات')}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.parentId ? '— ' : ''}
                {getAdminReferenceText(cat.name, locale, cat.slug)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            aria-label={tr(locale, 'فیلتر وضعیت', 'Filter by status', 'تصفية حسب الحالة')}
            className="min-h-[42px] border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
          >
            <option value="all">{tr(locale, 'همه وضعیت‌ها', 'All statuses', 'جميع الحالات')}</option>
            <option value="active">{tr(locale, 'فعال', 'Active', 'نشط')}</option>
            <option value="inactive">{tr(locale, 'غیرفعال', 'Inactive', 'غير نشط')}</option>
          </select>

          <select
            value={translationFilter}
            onChange={(e) => setTranslationFilter(e.target.value as 'all' | TranslationStatus)}
            aria-label={tr(
              locale,
              'فیلتر وضعیت ترجمه',
              'Filter by translation status',
              'تصفية حسب حالة الترجمة'
            )}
            className="min-h-[42px] border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
          >
            <option value="all">
              {tr(locale, 'همه وضعیت‌های ترجمه', 'All translations', 'جميع حالات الترجمة')}
            </option>
            <option value="complete">{TRANSLATION_STATUS_LABELS.complete[locale]}</option>
            <option value="incomplete">{TRANSLATION_STATUS_LABELS.incomplete[locale]}</option>
            <option value="needs_review">{TRANSLATION_STATUS_LABELS.needs_review[locale]}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as AdminSortKey)}
            aria-label={tr(locale, 'مرتب‌سازی', 'Sort by', 'ترتيب حسب')}
            className="min-h-[42px] border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
          >
            <option value="newest">{tr(locale, 'جدیدترین', 'Newest', 'الأحدث')}</option>
            <option value="oldest">{tr(locale, 'قدیمی‌ترین', 'Oldest', 'الأقدم')}</option>
            <option value="toman_asc">
              {tr(locale, 'تومان: کم به زیاد', 'Toman: Low-High', 'التومان: من الأقل')}
            </option>
            <option value="toman_desc">
              {tr(locale, 'تومان: زیاد به کم', 'Toman: High-Low', 'التومان: من الأعلى')}
            </option>
            <option value="usd_asc">
              {tr(locale, 'دلار: کم به زیاد', 'USD: Low-High', 'الدولار: من الأقل')}
            </option>
            <option value="usd_desc">
              {tr(locale, 'دلار: زیاد به کم', 'USD: High-Low', 'الدولار: من الأعلى')}
            </option>
          </select>

          <div className="hidden items-center bg-[#ECE9E2] p-0.5 md:flex">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              aria-label={tr(locale, 'نمایش جدول', 'Table view', 'عرض جدول')}
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center ${
                viewMode === 'table' ? 'bg-[#FFFFFF] text-[#141413]' : 'text-[#58554F]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              aria-label={tr(locale, 'نمایش کارتی', 'Card view', 'عرض بطاقات')}
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center ${
                viewMode === 'grid' ? 'bg-[#FFFFFF] text-[#141413]' : 'text-[#58554F]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            aria-label={tr(locale, 'به‌روزرسانی', 'Refresh', 'تحديث')}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[#141413] hover:border-[#141413] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Loading / Empty / List */}
      {loading ? (
        <div className="flex items-center gap-3 py-14 text-[14px] text-[#58554F]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" />
          <span>
            {tr(
              locale,
              'در حال بارگذاری فرش‌ها از Firestore...',
              'Loading carpets...',
              'جارٍ تحميل السجاد...'
            )}
          </span>
        </div>
      ) : error && products.length === 0 ? (
        <div
          role="alert"
          className="border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-14 text-center text-[#7A3530]"
        >
          <AlertCircle className="mx-auto h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
          <h3 className="mt-3 text-[18px] font-semibold">
            {tr(
              locale,
              'خطا در بارگذاری فهرست فرش‌ها',
              'Failed to load carpets',
              'تعذر تحميل قائمة السجاد'
            )}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-[1.8] text-[#5C3A37]">
            {error}
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-6 text-[13px] font-medium text-[#7A3530] transition-colors hover:bg-[#7A3530] hover:text-[#FAF9F6] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-16 text-center">
          <h3 className="text-[18px] font-semibold text-[#141413]">
            {tr(
              locale,
              'هنوز فرشی ثبت نشده است',
              'No carpets published yet',
              'لم تتم إضافة أي سجادة بعد'
            )}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-[1.8] text-[#58554F]">
            {tr(
              locale,
              'هیچ محصول آزمایشی به‌عنوان کالای واقعی نمایش داده نمی‌شود. با کلیک روی دکمه زیر اولین فرش واقعی خود را ثبت کنید.',
              'No demo products are shown as live inventory. Add your first real carpet below.',
              'لا تُعرض أي منتجات تجريبية كمخزون حقيقي. أضف أول سجادة حقيقية أدناه.'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] hover:bg-[#7B6343]"
          >
            <Plus className="h-4 w-4" />
            <span>{tr(locale, 'افزودن اولین فرش', 'Add First Carpet', 'إضافة أول سجادة')}</span>
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-12 text-center text-[13px] text-[#58554F]">
          {tr(
            locale,
            'فرشی با این فیلتر یافت نشد.',
            'No carpets match your current filters.',
            'لا توجد سجاد مطابقة للمرشحات الحالية.'
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          {viewMode === 'table' && (
            <div className="hidden overflow-x-auto border border-[#D6D1C6] bg-[#FFFFFF] md:block">
              <table className="w-full border-collapse text-start text-[13px]">
                <thead>
                  <tr className="border-b border-[#D6D1C6] bg-[#ECE9E2]/60 text-[#4F4B44]">
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'فرش و کد', 'Carpet & SKU', 'السجادة والرمز')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'دسته‌بندی', 'Category', 'الفئة')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'قیمت تومان', 'Toman', 'تومان')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'قیمت دلار', 'USD', 'دولار')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'موجودی', 'Stock', 'المخزون')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'ترجمه (۳ زبان)', 'Translation', 'الترجمة')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {tr(locale, 'وضعیت', 'Status', 'الحالة')}
                    </th>
                    <th className="px-4 py-3 text-end font-medium">
                      {tr(locale, 'عملیات', 'Actions', 'الإجراءات')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => {
                    const refName = getAdminReferenceText(product.name, locale, product.sku);
                    const report = reportByProductId.get(product.id)!;
                    return (
                      <tr
                        key={product.id}
                        className="border-b border-[#E5E1D8] last:border-b-0 hover:bg-[#FAF9F6]"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {product.mainImageUrl ? (
                              <img
                                src={product.mainImageUrl}
                                alt={refName}
                                className="h-14 w-11 shrink-0 border border-[#D9D5CC] object-cover"
                              />
                            ) : (
                              <div className="flex h-14 w-11 shrink-0 items-center justify-center border border-[#D9D5CC] bg-[#ECE9E2] text-[#7A7368]">
                                <ImageOff className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#141413]">{refName}</p>
                              <p
                                dir="ltr"
                                className="tabular-nums mt-0.5 text-start font-mono text-[11px] text-[#6B655B]"
                              >
                                {product.sku}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[#4F4B44]">
                          {getCategoryLabel(product)}
                        </td>
                        <td className="tabular-nums px-4 py-3 font-medium text-[#141413]">
                          {product.priceToman > 0 ? formatToman(product.priceToman, locale) : '—'}
                        </td>
                        <td
                          dir="ltr"
                          className="tabular-nums px-4 py-3 text-start font-medium text-[#141413]"
                        >
                          {product.priceUsd > 0 ? formatUsd(product.priceUsd, 'en') : '—'}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-[#4F4B44]">
                          {formatNumber(product.stockQuantity, locale)}
                        </td>
                        <td className="px-4 py-3">
                          <TranslationStatusBadge report={report} />
                        </td>
                        <td className="px-4 py-3 text-[12px]">
                          <span
                            className={
                              product.isActive
                                ? 'font-medium text-[#29432F]'
                                : 'font-medium text-[#7A3530]'
                            }
                          >
                            {product.isActive
                              ? tr(locale, 'فعال', 'Active', 'نشط')
                              : tr(locale, 'غیرفعال', 'Inactive', 'غير نشط')}
                          </span>
                          <span className="mx-1.5 text-[#C2BCB0]">·</span>
                          <span className="text-[#58554F]">
                            {st.shop.availability[product.availability]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailProduct(product)}
                              aria-label={tr(locale, 'مشاهده جزئیات', 'View details', 'عرض التفاصيل')}
                              title={tr(locale, 'مشاهده جزئیات', 'View details', 'عرض التفاصيل')}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413]"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busyId === product.id}
                              onClick={() => void handleToggleActive(product)}
                              aria-label={
                                product.isActive
                                  ? tr(locale, 'غیرفعال کردن', 'Deactivate', 'إيقاف')
                                  : tr(locale, 'فعال کردن', 'Activate', 'تفعيل')
                              }
                              title={
                                product.isActive
                                  ? tr(locale, 'غیرفعال کردن', 'Deactivate', 'إيقاف')
                                  : tr(locale, 'فعال کردن', 'Activate', 'تفعيل')
                              }
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#9C815D] disabled:opacity-40"
                            >
                              {product.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(product);
                                setFormOpen(true);
                              }}
                              aria-label={tr(locale, 'ویرایش', 'Edit', 'تعديل')}
                              title={tr(locale, 'ویرایش', 'Edit', 'تعديل')}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413]"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(product)}
                              aria-label={tr(locale, 'حذف', 'Delete', 'حذف')}
                              title={tr(locale, 'حذف', 'Delete', 'حذف')}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Card Grid View (always on mobile; optional on desktop) */}
          <div
            className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 ${
              viewMode === 'table' ? 'md:hidden' : ''
            }`}
          >
            {filteredProducts.map((product) => {
              const refName = getAdminReferenceText(product.name, locale, product.sku);
              const report = reportByProductId.get(product.id)!;
              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden border border-[#D6D1C6] bg-[#FFFFFF]"
                >
                  <div className="aspect-[4/5] w-full bg-[#ECE9E2]">
                    {product.mainImageUrl ? (
                      <img
                        src={product.mainImageUrl}
                        alt={refName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#7A7368]">
                        <ImageOff className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B655B]">
                        <span dir="ltr" className="font-mono">
                          {product.sku}
                        </span>
                        <span
                          className={
                            product.isActive
                              ? 'font-medium text-[#29432F]'
                              : 'font-medium text-[#7A3530]'
                          }
                        >
                          {product.isActive
                            ? tr(locale, 'فعال', 'Active', 'نشط')
                            : tr(locale, 'غیرفعال', 'Inactive', 'غير نشط')}
                        </span>
                      </div>
                      <h3 className="text-[16px] font-semibold leading-[1.35] text-[#111111]">
                        {refName}
                      </h3>
                      <p className="text-[12px] text-[#58554F]">{getCategoryLabel(product)}</p>
                      <TranslationStatusBadge report={report} />
                      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#EFECE6] pt-2 text-[12px]">
                        <div>
                          <span className="block text-[10px] text-[#6B655B]">
                            {tr(locale, 'تومان', 'IRT', 'تومان')}
                          </span>
                          <span className="tabular-nums font-medium text-[#111111]">
                            {product.priceToman > 0 ? formatToman(product.priceToman, locale) : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#6B655B]">USD</span>
                          <span
                            dir="ltr"
                            className="tabular-nums block text-start font-medium text-[#111111]"
                          >
                            {product.priceUsd > 0 ? formatUsd(product.priceUsd, 'en') : '—'}
                          </span>
                        </div>
                      </div>
                      <p className="tabular-nums text-[12px] text-[#58554F]">
                        {tr(locale, 'موجودی', 'Stock', 'المخزون')}:{' '}
                        {formatNumber(product.stockQuantity, locale)} ·{' '}
                        {st.shop.availability[product.availability]}
                      </p>
                    </div>

                    <div className="mt-4 grid grid-cols-4 gap-2 border-t border-[#EFECE6] pt-3">
                      <button
                        type="button"
                        onClick={() => setDetailProduct(product)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#141413]"
                        aria-label={tr(locale, 'مشاهده جزئیات', 'Details', 'التفاصيل')}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === product.id}
                        onClick={() => void handleToggleActive(product)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] hover:border-[#9C815D] disabled:opacity-40"
                        aria-label={
                          product.isActive
                            ? tr(locale, 'غیرفعال کردن', 'Deactivate', 'إيقاف')
                            : tr(locale, 'فعال کردن', 'Activate', 'تفعيل')
                        }
                      >
                        {product.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(product);
                          setFormOpen(true);
                        }}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center border border-[#141413] bg-[#141413] text-[#FAF9F6]"
                        aria-label={tr(locale, 'ویرایش', 'Edit', 'تعديل')}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(product)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                        aria-label={tr(locale, 'حذف', 'Delete', 'حذف')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Carpet Form Drawer */}
      <ProductFormModal
        isOpen={formOpen}
        editingProduct={editing}
        categories={categories}
        existingProducts={products}
        onClose={handleCloseForm}
        onSaved={handleSaved}
      />

      {/* Quick Detail Modal */}
      {detailProduct &&
        (() => {
          const refName = getAdminReferenceText(detailProduct.name, locale, detailProduct.sku);
          const report = reportByProductId.get(detailProduct.id) ?? evaluateProductTranslation(detailProduct);
          return (
            <div
              role="dialog"
              aria-modal="true"
              onClick={handleCloseDetail}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            >
              <div
                ref={detailDialogRef}
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[#D6D1C6] bg-[#FAF9F6] p-6 text-[#141413] focus:outline-none"
              >
                <div className="flex items-start justify-between gap-4 border-b border-[#D6D1C6] pb-4">
                  <div>
                    <p dir="ltr" className="font-mono text-[12px] text-[#6B655B]">
                      {detailProduct.sku}
                    </p>
                    <h3 className="mt-1 text-[20px] font-semibold">{refName}</h3>
                    <div className="mt-2">
                      <TranslationStatusBadge report={report} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseDetail}
                    aria-label={tr(locale, 'بستن', 'Close', 'إغلاق')}
                    className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {report.issues.length > 0 && (
                  <div className="mt-4 border border-[#9C815D]/40 bg-[#F7F1E6] px-4 py-2.5 text-[12px] text-[#5E492D]">
                    <ul className="list-disc space-y-1 ps-4">
                      {report.issues.map((issue, idx) => (
                        <li key={`${issue.field}-${issue.locale}-${idx}`}>
                          {formatIssueReason(issue, locale)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {detailProduct.mainImageUrl && (
                  <img
                    src={detailProduct.mainImageUrl}
                    alt={refName}
                    className="mt-4 max-h-64 w-full border border-[#D6D1C6] object-cover"
                  />
                )}

                <dl className="mt-4 divide-y divide-[#E5E1D8] text-[13px]">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6B655B]">{tr(locale, 'دسته‌بندی', 'Category', 'الفئة')}</dt>
                    <dd>{getCategoryLabel(detailProduct)}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'قیمت تومان', 'Toman Price', 'السعر بالتومان')}
                    </dt>
                    <dd className="tabular-nums font-medium">
                      {detailProduct.priceToman > 0 ? formatToman(detailProduct.priceToman, locale) : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'قیمت دلار', 'USD Price', 'السعر بالدولار')}
                    </dt>
                    <dd dir="ltr" className="tabular-nums font-medium">
                      {detailProduct.priceUsd > 0 ? formatUsd(detailProduct.priceUsd, 'en') : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6B655B]">{tr(locale, 'ابعاد', 'Dimensions', 'المقاسات')}</dt>
                    <dd>{detailProduct.dimensionsLabel}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'شانه / تراکم', 'Reed / Density', 'المشط / الكثافة')}
                    </dt>
                    <dd>
                      {detailProduct.reedCount || '—'} / {detailProduct.density || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#6B655B]">
                      {tr(locale, 'تاریخ ثبت', 'Created', 'تاريخ الإنشاء')}
                    </dt>
                    <dd>{formatDateTime(detailProduct.createdAt, locale)}</dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-wrap justify-end gap-3">
                  {detailProduct.isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        const slug = detailProduct.slug;
                        setDetailProduct(null);
                        navigateTo({ page: 'product', slug });
                      }}
                      className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#D6D1C6] bg-[#FFFFFF] px-4 text-[12px] font-medium hover:border-[#141413]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>
                        {tr(locale, 'مشاهده در فروشگاه', 'Open in Storefront', 'فتح في المتجر')}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const p = detailProduct;
                      setDetailProduct(null);
                      setEditing(p);
                      setFormOpen(true);
                    }}
                    className="min-h-[42px] cursor-pointer border border-[#141413] bg-[#141413] px-5 text-[12px] font-medium text-[#FAF9F6]"
                  >
                    {tr(locale, 'ویرایش', 'Edit', 'تعديل')}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Confirm Delete Modal */}
      {deleteTarget &&
        (() => {
          const refName = getAdminReferenceText(deleteTarget.name, locale, deleteTarget.sku);
          return (
            <div
              role="dialog"
              aria-modal="true"
              onClick={handleCloseDelete}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            >
              <div
                ref={deleteDialogRef}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md border border-[#D8B9B6] bg-[#FAF9F6] p-6 text-[#141413]"
              >
                <h3 className="text-[18px] font-semibold text-[#7A3530]">
                  {tr(locale, 'تأیید حذف فرش', 'Confirm Carpet Deletion', 'تأكيد حذف السجادة')}
                </h3>
                <p className="mt-3 text-[13px] leading-[1.8] text-[#4F4B44]">
                  {tr(
                    locale,
                    `آیا از حذف «${refName}» (${deleteTarget.sku}) اطمینان دارید؟ این فرش از فهرست فروش خارج می‌شود اما اطلاعات سفارش‌های قدیمی حفظ خواهند شد.`,
                    `Delete "${refName}" (${deleteTarget.sku})? It will be removed from the store while historical orders keep their saved snapshot.`,
                    `هل أنت متأكد من حذف «${refName}» (${deleteTarget.sku})؟ ستُزال من المتجر مع حفظ بيانات الطلبات السابقة.`
                  )}
                </p>
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    ref={deleteCancelBtnRef}
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={handleCloseDelete}
                    className="min-h-[42px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-5 text-[13px] font-medium disabled:opacity-50"
                  >
                    {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === deleteTarget.id}
                    onClick={() => void handleConfirmDelete()}
                    className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#7A3530] px-5 text-[13px] font-medium text-[#FAF9F6] disabled:opacity-60"
                  >
                    {busyId === deleteTarget.id && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{tr(locale, 'بله، حذف شود', 'Yes, Delete', 'نعم، حذف')}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
