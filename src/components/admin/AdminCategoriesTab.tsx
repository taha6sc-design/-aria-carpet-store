import { useCallback, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useDrawerA11y } from '../../hooks/useDrawerA11y';
import { useLocale } from '../../i18n/LocaleContext';
import { formatAdminFirestoreError } from '../../lib/firebase';
import { categoriesService } from '../../services/categoriesService';
import type { Category, Product } from '../../types/commerce';
import { formatNumber } from '../../utils/format';
import {
  evaluateCategoryTranslation,
  formatIssueReason,
  getAdminReferenceText,
  tr,
} from '../../utils/localization';
import { TranslationStatusBadge } from './TranslationStatusBadge';

interface AdminCategoriesTabProps {
  categories: Category[];
  products: Product[];
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onCatalogChanged: () => Promise<void>;
}

export function AdminCategoriesTab({
  categories,
  products,
  loading,
  error,
  onRefresh,
  onCatalogChanged,
}: AdminCategoriesTabProps) {
  const { locale } = useLocale();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [parentId, setParentId] = useState('');
  const [nameFa, setNameFa] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [slug, setSlug] = useState('');
  const [descFa, setDescFa] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const formDialogRef = useRef<HTMLFormElement | null>(null);
  const deleteDialogRef = useRef<HTMLDivElement | null>(null);
  const deleteCancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseForm = useCallback(() => {
    if (saving) return;
    setFormOpen(false);
  }, [saving]);

  const handleCloseDelete = useCallback(() => {
    if (busyId) return;
    setDeleteTarget(null);
  }, [busyId]);

  useDrawerA11y({
    isOpen: formOpen,
    onClose: handleCloseForm,
    containerRef: formDialogRef,
    initialFocusRef: formDialogRef,
  });

  useDrawerA11y({
    isOpen: Boolean(deleteTarget),
    onClose: handleCloseDelete,
    containerRef: deleteDialogRef,
    initialFocusRef: deleteCancelBtnRef,
  });

  const mainCategories = useMemo(
    () =>
      categories
        .filter((c) => !c.parentId)
        .sort(
          (a, b) =>
            a.sortOrder - b.sortOrder ||
            getAdminReferenceText(a.name, locale, a.slug).localeCompare(
              getAdminReferenceText(b.name, locale, b.slug),
              locale
            )
        ),
    [categories, locale]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const c of categories) {
      if (!c.parentId) continue;
      const arr = map.get(c.parentId) ?? [];
      arr.push(c);
      map.set(c.parentId, arr);
    }
    for (const arr of map.values()) {
      arr.sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          getAdminReferenceText(a.name, locale, a.slug).localeCompare(
            getAdminReferenceText(b.name, locale, b.slug),
            locale
          )
      );
    }
    return map;
  }, [categories, locale]);

  const draftReport = useMemo(
    () =>
      evaluateCategoryTranslation({
        name: { fa: nameFa, en: nameEn, ar: nameAr },
        description: { fa: descFa, en: descEn, ar: descAr },
      }),
    [nameFa, nameEn, nameAr, descFa, descEn, descAr]
  );

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const countProductsForCategory = (catId: string): number =>
    products.filter((p) => p.categoryId === catId || p.subcategoryId === catId).length;

  const openCreateModal = (initialParentId = '') => {
    setEditing(null);
    setParentId(initialParentId);
    setNameFa('');
    setNameEn('');
    setNameAr('');
    setSlug('');
    setDescFa('');
    setDescEn('');
    setDescAr('');
    setIsActive(true);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditing(cat);
    setParentId(cat.parentId);
    setNameFa(cat.name.fa);
    setNameEn(cat.name.en);
    setNameAr(cat.name.ar);
    setSlug(cat.slug);
    setDescFa(cat.description.fa);
    setDescEn(cat.description.en);
    setDescAr(cat.description.ar);
    setIsActive(cat.isActive);
    setFormError(null);
    setFormOpen(true);
  };

  const handleInitDefaults = async () => {
    setInitializing(true);
    try {
      const created = await categoriesService.initializeDefaultCategories(categories);
      await Promise.all([onRefresh(), onCatalogChanged()]);
      showToast(
        'ok',
        created > 0
          ? tr(
              locale,
              `${formatNumber(created, locale)} دسته‌بندی استاندارد با موفقیت ایجاد شد.`,
              `${created} standard categories created.`,
              `تم إنشاء ${formatNumber(created, locale)} فئات قياسية بنجاح.`
            )
          : tr(
              locale,
              'تمام دسته‌بندی‌های استاندارد از قبل ایجاد شده‌اند.',
              'All standard categories are already initialized.',
              'جميع الفئات القياسية مُنشأة مسبقاً.'
            )
      );
    } catch (err) {
      showToast(
        'err',
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در ایجاد دسته‌بندی‌های پیش‌فرض. دسترسی مدیر و قوانین پایگاه داده را بررسی کنید.',
            'Failed to initialize standard categories.',
            'تعذر إنشاء الفئات القياسية. يرجى التحقق من صلاحيات المدير وقواعد قاعدة البيانات.'
          )
        )
      );
    } finally {
      setInitializing(false);
    }
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setFormError(null);

    if (!nameFa.trim()) {
      setFormError(
        tr(
          locale,
          'نام فارسی دسته‌بندی الزامی است.',
          'Persian category name is required.',
          'اسم الفئة بالفارسية مطلوب.'
        )
      );
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await categoriesService.update(
          editing.id,
          {
            name: { fa: nameFa.trim(), en: nameEn.trim(), ar: nameAr.trim() },
            description: {
              fa: descFa.trim(),
              en: descEn.trim(),
              ar: descAr.trim(),
            },
            slug: slug.trim() || editing.slug,
            parentId,
            isActive,
          },
          editing,
          categories
        );
        showToast(
          'ok',
          tr(
            locale,
            'دسته‌بندی در هر سه زبان ذخیره شد.',
            'Category updated across all three languages.',
            'تم تحديث الفئة بجميع اللغات الثلاث.'
          )
        );
      } else {
        const siblings = parentId ? childrenByParent.get(parentId) ?? [] : mainCategories;
        const maxSort = siblings.reduce((m, c) => Math.max(m, c.sortOrder), 0);
        await categoriesService.create(
          {
            name: { fa: nameFa.trim(), en: nameEn.trim(), ar: nameAr.trim() },
            description: {
              fa: descFa.trim(),
              en: descEn.trim(),
              ar: descAr.trim(),
            },
            slug: slug.trim() || undefined,
            parentId,
            sortOrder: maxSort + 10,
            isActive,
          },
          categories
        );
        showToast(
          'ok',
          tr(locale, 'دسته‌بندی جدید ایجاد شد.', 'Category created.', 'تم إنشاء الفئة الجديدة.')
        );
      }
      setFormOpen(false);
      await Promise.all([onRefresh(), onCatalogChanged()]);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'CATEGORY_SLUG_EXISTS') {
        setFormError(
          tr(
            locale,
            'این نامک (Slug) قبلاً ثبت شده است.',
            'This category slug already exists.',
            'هذا المعرّف (Slug) مستخدم بالفعل.'
          )
        );
      } else if (code === 'CATEGORY_SELF_PARENT') {
        setFormError(
          tr(
            locale,
            'دسته‌بندی نمی‌تواند زیرمجموعه خودش باشد.',
            'A category cannot be its own parent.',
            'لا يمكن أن تكون الفئة أباً لنفسها.'
          )
        );
      } else {
        setFormError(
          formatAdminFirestoreError(
            err,
            locale,
            tr(
              locale,
              'خطا در ذخیره دسته‌بندی در Firestore.',
              'Failed to save category.',
              'تعذر حفظ الفئة في Firestore.'
            )
          )
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    setBusyId(cat.id);
    try {
      await categoriesService.update(cat.id, { isActive: !cat.isActive }, cat, categories);
      await Promise.all([onRefresh(), onCatalogChanged()]);
      showToast(
        'ok',
        !cat.isActive
          ? tr(locale, 'دسته‌بندی فعال شد.', 'Category activated.', 'تم تفعيل الفئة.')
          : tr(locale, 'دسته‌بندی غیرفعال شد.', 'Category deactivated.', 'تم إيقاف الفئة.')
      );
    } catch (err) {
      showToast(
        'err',
        formatAdminFirestoreError(
          err,
          locale,
          tr(locale, 'خطا در تغییر وضعیت.', 'Failed to update status.', 'تعذر تحديث الحالة.')
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReorder = async (siblings: Category[], idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= siblings.length) return;
    const current = siblings[idx];
    const swap = siblings[targetIdx];
    const orderA = current.sortOrder === swap.sortOrder ? current.sortOrder + direction : swap.sortOrder;
    const orderB = current.sortOrder;

    setBusyId(current.id);
    try {
      await Promise.all([
        categoriesService.update(current.id, { sortOrder: orderA }, current, categories),
        categoriesService.update(swap.id, { sortOrder: orderB }, swap, categories),
      ]);
      await Promise.all([onRefresh(), onCatalogChanged()]);
    } catch (err) {
      showToast(
        'err',
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در تغییر ترتیب دسته‌بندی‌ها.',
            'Failed to reorder categories.',
            'تعذر إعادة ترتيب الفئات.'
          )
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const deleteBlockReason = (cat: Category): string | null => {
    const childCount = (childrenByParent.get(cat.id) ?? []).length;
    if (childCount > 0) {
      return tr(
        locale,
        `این دسته‌بندی دارای ${formatNumber(childCount, locale)} زیر دسته‌بندی است. ابتدا زیر دسته‌ها را حذف یا منتقل کنید.`,
        `This category has ${childCount} subcategories. Remove or move them first.`,
        `تحتوي هذه الفئة على ${formatNumber(childCount, locale)} فئات فرعية. يرجى حذفها أو نقلها أولاً.`
      );
    }
    const prodCount = countProductsForCategory(cat.id);
    if (prodCount > 0) {
      return tr(
        locale,
        `این دسته‌بندی به ${formatNumber(prodCount, locale)} فرش اختصاص داده شده است. تا زمانی که محصولی در این دسته باشد، حذف آن مجاز نیست تا محصولات بدون دسته‌بندی نمانند.`,
        `${prodCount} carpets are assigned to this category. Reassign them before deleting.`,
        `يوجد ${formatNumber(prodCount, locale)} سجادة مرتبطة بهذه الفئة. يرجى نقلها قبل الحذف.`
      );
    }
    return null;
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const block = deleteBlockReason(deleteTarget);
    if (block) {
      showToast('err', block);
      setDeleteTarget(null);
      return;
    }
    setBusyId(deleteTarget.id);
    try {
      await categoriesService.remove(deleteTarget.id);
      setDeleteTarget(null);
      await Promise.all([onRefresh(), onCatalogChanged()]);
      showToast('ok', tr(locale, 'دسته‌بندی حذف شد.', 'Category deleted.', 'تم حذف الفئة.'));
    } catch (err) {
      showToast(
        'err',
        formatAdminFirestoreError(
          err,
          locale,
          tr(locale, 'خطا در حذف دسته‌بندی.', 'Failed to delete category.', 'تعذر حذف الفئة.')
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  const inputClass =
    'mt-1.5 min-h-[42px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3.5 py-2 text-[13px] text-[#141413] focus:border-[#9C815D] focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[20px] font-semibold text-[#141413]">
            {tr(locale, 'مدیریت دسته‌بندی فرش‌ها', 'Carpet Categories', 'إدارة فئات السجاد')}
          </h2>
          <p className="mt-1 text-[13px] text-[#58554F]">
            {tr(
              locale,
              'ساختار سلسله‌مراتبی دستباف، ماشینی (۷۰۰ تا ۱۷۰۰ شانه)، وینتیج و فانتزی با هماهنگی سه‌زبانه.',
              'Hierarchical taxonomy for Handwoven, Machine-Made (700–1700 reed), Vintage, and Fantasy carpets with trilingual sync.',
              'هيكلية متدرجة للسجاد اليدوي والآلي (700–1700 مشط) والفينتاج والفانتازي مع مزامنة ثلاثية اللغات.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={initializing}
            onClick={() => void handleInitDefaults()}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#9C815D] bg-[#FAF9F6] px-4 text-[12px] font-medium whitespace-nowrap text-[#5E492D] hover:bg-[#9C815D] hover:text-[#FAF9F6] disabled:opacity-60"
          >
            {initializing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
            <span>
              {tr(
                locale,
                'ایجاد ساختار پیش‌فرض فروشگاه',
                'Initialize Standard Structure',
                'إنشاء الهيكل القياسي للمتجر'
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('')}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#141413] px-4 text-[12px] font-medium whitespace-nowrap text-[#FAF9F6] hover:bg-[#7B6343]"
          >
            <Plus className="h-4 w-4" />
            <span>{tr(locale, 'دسته‌بندی اصلی جدید', 'New Main Category', 'فئة رئيسية جديدة')}</span>
          </button>
        </div>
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

      {error && mainCategories.length > 0 && (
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

      {loading ? (
        <div className="flex items-center gap-3 py-12 text-[14px] text-[#58554F]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9C815D]" />
          <span>
            {tr(locale, 'در حال بارگذاری دسته‌بندی‌ها...', 'Loading categories...', 'جارٍ تحميل الفئات...')}
          </span>
        </div>
      ) : error && mainCategories.length === 0 ? (
        <div
          role="alert"
          className="border border-[#D8B9B6] bg-[#FAF4F3] px-6 py-14 text-center text-[#7A3530]"
        >
          <AlertCircle className="mx-auto h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
          <h3 className="mt-3 text-[18px] font-semibold">
            {tr(
              locale,
              'خطا در بارگذاری دسته‌بندی‌ها',
              'Failed to load categories',
              'تعذر تحميل الفئات'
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
      ) : mainCategories.length === 0 ? (
        <div className="border border-[#D6D1C6] bg-[#FAF9F6] px-6 py-14 text-center">
          <h3 className="text-[18px] font-semibold text-[#141413]">
            {tr(locale, 'هنوز دسته‌بندی ثبت نشده است', 'No categories created yet', 'لم تتم إضافة أي فئات بعد')}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-[1.8] text-[#58554F]">
            {tr(
              locale,
              'با کلیک روی دکمه زیر، ساختار دقیق فرش‌های دستباف، ماشینی (۷۰۰، ۱۰۰۰، ۱۲۰۰، ۱۵۰۰ و ۱۷۰۰ شانه)، وینتیج و فانتزی در Firestore ایجاد می‌شود.',
              'Initialize the exact Handwoven, Machine-Made (700–1700 reed), Vintage, and Fantasy categories in Firestore.',
              'انقر أدناه لإنشاء فئات السجاد اليدوي والآلي (700–1700 مشط) والفينتاج والفانتازي في Firestore.'
            )}
          </p>
          <button
            type="button"
            disabled={initializing}
            onClick={() => void handleInitDefaults()}
            className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] hover:bg-[#7B6343]"
          >
            {initializing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
            <span>
              {tr(
                locale,
                'ایجاد ساختار استاندارد دسته‌بندی‌ها',
                'Create Standard Categories',
                'إنشاء الفئات القياسية'
              )}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {mainCategories.map((main, mIdx) => {
            const subs = childrenByParent.get(main.id) ?? [];
            const mainCount = countProductsForCategory(main.id);
            const mainReport = evaluateCategoryTranslation(main);
            return (
              <div key={main.id} className="border border-[#D6D1C6] bg-[#FFFFFF]">
                {/* Main Category Row */}
                <div className="flex flex-col gap-3 border-b border-[#E5E1D8] bg-[#FAF9F6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[16px] font-semibold text-[#141413]">
                        {getAdminReferenceText(main.name, locale, main.slug)}
                      </h3>
                      <span className="text-[12px] text-[#6B655B]">·</span>
                      <span
                        className={
                          main.isActive
                            ? 'text-[12px] font-medium text-[#29432F]'
                            : 'text-[12px] font-medium text-[#7A3530]'
                        }
                      >
                        {main.isActive
                          ? tr(locale, 'فعال', 'Active', 'نشط')
                          : tr(locale, 'غیرفعال', 'Inactive', 'غير نشط')}
                      </span>
                      <span className="text-[12px] text-[#6B655B]">·</span>
                      <span className="tabular-nums text-[12px] text-[#58554F]">
                        {formatNumber(mainCount, locale)} {tr(locale, 'فرش', 'items', 'منتج')}
                      </span>
                      <TranslationStatusBadge report={mainReport} />
                    </div>
                    <p dir="ltr" className="mt-0.5 text-start font-mono text-[11px] text-[#7A7368]">
                      /{main.slug}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openCreateModal(main.id)}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[11px] font-medium text-[#141413] hover:border-[#9C815D]"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>{tr(locale, 'زیر دسته', 'Add Sub', 'فئة فرعية')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={mIdx === 0 || busyId === main.id}
                      onClick={() => void handleReorder(mainCategories, mIdx, -1)}
                      aria-label={tr(locale, 'بالا', 'Move up', 'تحريك لأعلى')}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={mIdx === mainCategories.length - 1 || busyId === main.id}
                      onClick={() => void handleReorder(mainCategories, mIdx, 1)}
                      aria-label={tr(locale, 'پایین', 'Move down', 'تحريك لأسفل')}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === main.id}
                      onClick={() => void handleToggleActive(main)}
                      aria-label={
                        main.isActive
                          ? tr(locale, 'غیرفعال کردن', 'Deactivate', 'إيقاف')
                          : tr(locale, 'فعال کردن', 'Activate', 'تفعيل')
                      }
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF]"
                    >
                      {main.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(main)}
                      aria-label={tr(locale, 'ویرایش', 'Edit', 'تعديل')}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(main)}
                      aria-label={tr(locale, 'حذف', 'Delete', 'حذف')}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D8B9B6] bg-[#FFFFFF] text-[#7A3530]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Subcategories List */}
                {subs.length === 0 ? (
                  <p className="px-5 py-3 text-[12px] text-[#7A7368]">
                    {tr(
                      locale,
                      'زیر دسته‌بندی ثبت نشده است.',
                      'No subcategories yet.',
                      'لا توجد فئات فرعية بعد.'
                    )}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFECE6]">
                    {subs.map((sub, sIdx) => {
                      const subCount = countProductsForCategory(sub.id);
                      const subReport = evaluateCategoryTranslation(sub);
                      return (
                        <li
                          key={sub.id}
                          className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:ps-10"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-[13px]">
                            <span className="font-medium text-[#141413]">
                              {getAdminReferenceText(sub.name, locale, sub.slug)}
                            </span>
                            <span className="text-[#C2BCB0]">·</span>
                            <span
                              className={
                                sub.isActive
                                  ? 'text-[11px] text-[#29432F]'
                                  : 'text-[11px] text-[#7A3530]'
                              }
                            >
                              {sub.isActive
                                ? tr(locale, 'فعال', 'Active', 'نشط')
                                : tr(locale, 'غیرفعال', 'Inactive', 'غير نشط')}
                            </span>
                            <span className="text-[#C2BCB0]">·</span>
                            <span className="tabular-nums text-[11px] text-[#58554F]">
                              {formatNumber(subCount, locale)} {tr(locale, 'فرش', 'items', 'منتج')}
                            </span>
                            <TranslationStatusBadge report={subReport} />
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={sIdx === 0 || busyId === sub.id}
                              onClick={() => void handleReorder(subs, sIdx, -1)}
                              aria-label={tr(locale, 'بالا', 'Move up', 'تحريك لأعلى')}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={sIdx === subs.length - 1 || busyId === sub.id}
                              onClick={() => void handleReorder(subs, sIdx, 1)}
                              aria-label={tr(locale, 'پایین', 'Move down', 'تحريك لأسفل')}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyId === sub.id}
                              onClick={() => void handleToggleActive(sub)}
                              aria-label={
                                sub.isActive
                                  ? tr(locale, 'غیرفعال کردن', 'Deactivate', 'إيقاف')
                                  : tr(locale, 'فعال کردن', 'Activate', 'تفعيل')
                              }
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6]"
                            >
                              {sub.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(sub)}
                              aria-label={tr(locale, 'ویرایش', 'Edit', 'تعديل')}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(sub)}
                              aria-label={tr(locale, 'حذف', 'Delete', 'حذف')}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={handleCloseForm}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <form
            ref={formDialogRef}
            tabIndex={-1}
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#D6D1C6] bg-[#FAF9F6] p-6 text-[#141413] focus:outline-none"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#D6D1C6] pb-3">
              <div>
                <h3 className="text-[18px] font-semibold">
                  {editing
                    ? tr(locale, 'ویرایش دسته‌بندی', 'Edit Category', 'تعديل الفئة')
                    : parentId
                      ? tr(locale, 'افزودن زیر دسته‌بندی', 'Add Subcategory', 'إضافة فئة فرعية')
                      : tr(locale, 'افزودن دسته‌بندی اصلی', 'Add Main Category', 'إضافة فئة رئيسية')}
                </h3>
                <div className="mt-2">
                  <TranslationStatusBadge report={draftReport} />
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleCloseForm}
                aria-label={tr(locale, 'بستن', 'Close', 'إغلاق')}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-[#D6D1C6] bg-[#FFFFFF] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {draftReport.issues.length > 0 && (
              <div className="mt-4 border border-[#9C815D]/40 bg-[#F7F1E6] px-4 py-2.5 text-[12px] text-[#5E492D]">
                <ul className="list-disc space-y-1 ps-4">
                  {draftReport.issues.map((issue, idx) => (
                    <li key={`${issue.field}-${issue.locale}-${idx}`}>
                      {formatIssueReason(issue, locale)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="cat-parent" className="block text-[12px] font-medium">
                  {tr(locale, 'دسته‌بندی والد (برای زیر دسته)', 'Parent Category', 'الفئة الرئيسية')}
                </label>
                <select
                  id="cat-parent"
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {tr(
                      locale,
                      '— دسته‌بندی اصلی (سطح اول)',
                      '— Main Category (Top Level)',
                      '— فئة رئيسية (المستوى الأول)'
                    )}
                  </option>
                  {mainCategories
                    .filter((c) => !editing || c.id !== editing.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {getAdminReferenceText(c.name, locale, c.slug)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="cat-name-fa" className="block text-[12px] font-medium">
                    نام فارسی <span className="text-[#9C815D]">*</span>
                  </label>
                  <input
                    id="cat-name-fa"
                    type="text"
                    dir="rtl"
                    required
                    maxLength={120}
                    value={nameFa}
                    onChange={(e) => setNameFa(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cat-name-en" className="block text-[12px] font-medium">
                    English Name
                  </label>
                  <input
                    id="cat-name-en"
                    type="text"
                    dir="ltr"
                    maxLength={120}
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="cat-name-ar" className="block text-[12px] font-medium">
                    الاسم بالعربية
                  </label>
                  <input
                    id="cat-name-ar"
                    type="text"
                    dir="rtl"
                    maxLength={120}
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cat-slug" className="block text-[12px] font-medium">
                  {tr(locale, 'نامک انگلیسی (Slug — اختیاری)', 'URL Slug (optional)', 'المعرّف الإنجليزي (Slug — اختياري)')}
                </label>
                <input
                  id="cat-slug"
                  type="text"
                  dir="ltr"
                  maxLength={120}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="e.g. 1200-reed"
                  className={`${inputClass} font-mono text-start`}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="cat-desc-fa" className="block text-[12px] font-medium">
                    {tr(locale, 'توضیح (فارسی)', 'Description (FA)', 'الوصف (الفارسية)')}
                  </label>
                  <textarea
                    id="cat-desc-fa"
                    dir="rtl"
                    rows={2}
                    maxLength={500}
                    value={descFa}
                    onChange={(e) => setDescFa(e.target.value)}
                    className={`${inputClass} resize-y`}
                  />
                </div>
                <div>
                  <label htmlFor="cat-desc-en" className="block text-[12px] font-medium">
                    {tr(locale, 'توضیح (انگلیسی)', 'Description (EN)', 'الوصف (الإنجليزية)')}
                  </label>
                  <textarea
                    id="cat-desc-en"
                    dir="ltr"
                    rows={2}
                    maxLength={500}
                    value={descEn}
                    onChange={(e) => setDescEn(e.target.value)}
                    className={`${inputClass} resize-y`}
                  />
                </div>
                <div>
                  <label htmlFor="cat-desc-ar" className="block text-[12px] font-medium">
                    {tr(locale, 'توضیح (عربی)', 'Description (AR)', 'الوصف (العربية)')}
                  </label>
                  <textarea
                    id="cat-desc-ar"
                    dir="rtl"
                    rows={2}
                    maxLength={500}
                    value={descAr}
                    onChange={(e) => setDescAr(e.target.value)}
                    className={`${inputClass} resize-y`}
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#141413]"
                />
                <span>
                  {tr(locale, 'فعال در فروشگاه', 'Active in storefront', 'نشط في المتجر')}
                </span>
              </label>

              {formError && (
                <p role="alert" className="text-[12px] text-[#7A3530]">
                  {formError}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={handleCloseForm}
                className="min-h-[42px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-5 text-[13px] disabled:opacity-50"
              >
                {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium text-[#FAF9F6] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{tr(locale, 'ذخیره', 'Save', 'حفظ')}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Warning / Confirmation Modal */}
      {deleteTarget &&
        (() => {
          const blockMsg = deleteBlockReason(deleteTarget);
          const refTitle = getAdminReferenceText(deleteTarget.name, locale, deleteTarget.slug);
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
                  {blockMsg
                    ? tr(locale, 'امکان حذف وجود ندارد', 'Deletion Blocked', 'لا يمكن الحذف')
                    : tr(locale, 'تأیید حذف دسته‌بندی', 'Confirm Category Deletion', 'تأكيد حذف الفئة')}
                </h3>
                <p className="mt-3 text-[13px] leading-[1.8] text-[#4F4B44]">
                  {blockMsg ||
                    tr(
                      locale,
                      `آیا از حذف «${refTitle}» اطمینان دارید؟`,
                      `Delete "${refTitle}"?`,
                      `هل أنت متأكد من حذف «${refTitle}»؟`
                    )}
                </p>
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    ref={deleteCancelBtnRef}
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={handleCloseDelete}
                    className="min-h-[42px] cursor-pointer border border-[#D6D1C6] bg-[#FFFFFF] px-5 text-[13px] disabled:opacity-50"
                  >
                    {blockMsg
                      ? tr(locale, 'متوجه شدم', 'Close', 'فهمت')
                      : tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                  </button>
                  {!blockMsg && (
                    <button
                      type="button"
                      disabled={busyId === deleteTarget.id}
                      onClick={() => void handleConfirmDelete()}
                      className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#7A3530] px-5 text-[13px] font-medium text-[#FAF9F6]"
                    >
                      {busyId === deleteTarget.id && <Loader2 className="h-4 w-4 animate-spin" />}
                      <span>{tr(locale, 'بله، حذف شود', 'Delete', 'نعم، حذف')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
