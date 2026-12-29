import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Grid2x2,
  Info,
  LayoutTemplate,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { DEFAULT_HOMEPAGE_SEED } from '../../data/homepageSeed';
import { useLocale } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { formatAdminFirestoreError } from '../../lib/firebase';
import {
  homepageContentService,
  MAX_BRANCH_ITEMS,
  MAX_BRANCH_PLANNED_FIELDS,
  MAX_CRITERIA_DETAILS,
  MAX_CRITERIA_ITEMS,
  MAX_FEATURED_PRODUCTS,
  MAX_HERO_STANDARDS,
  validateHomepageContent,
} from '../../services/homepageContentService';
import type {
  HomepageBranchItem,
  HomepageContent,
  HomepageCriteriaCard,
  HomepageCriteriaIcon,
  HomepageCriteriaVariant,
  HomepageFrameTone,
  HomepageHeroStatus,
  LocalizedText,
  Product,
} from '../../types/commerce';
import { formatNumber } from '../../utils/format';
import { getStrictLocalizedText, tr } from '../../utils/localization';
import { CRITERIA_ICON_OPTIONS, CriteriaIcon } from '../ui/CriteriaIcon';
import { AdminContactSettingsTab } from './AdminContactSettingsTab';
import { HomepageImageUploader } from './HomepageImageUploader';
import { LocalizedFieldInputs } from './LocalizedFieldInputs';

interface AdminHomepageContentTabProps {
  products: Product[];
  onPublished: () => Promise<void>;
  onContactSaved: () => Promise<void>;
}

type SectionKey = 'hero' | 'featured' | 'branches' | 'criteria' | 'contact';
type LoadStatus = 'loading' | 'error' | 'empty' | 'ready';

const TONE_OPTIONS: { key: HomepageFrameTone; labelFa: string; labelEn: string; labelAr: string }[] = [
  { key: 'travertine', labelFa: 'تراورتن روشن', labelEn: 'Travertine', labelAr: 'ترافرتين' },
  { key: 'sand', labelFa: 'شنی گرم', labelEn: 'Sand', labelAr: 'رملي' },
  { key: 'linen', labelFa: 'کتان روشن', labelEn: 'Linen', labelAr: 'كتان' },
  { key: 'umber', labelFa: 'قهوه‌ای تیره', labelEn: 'Umber', labelAr: 'داكن دافئ' },
  { key: 'charcoal', labelFa: 'ذغالی', labelEn: 'Charcoal', labelAr: 'فحمي' },
  { key: 'obsidian', labelFa: 'ابسیدین', labelEn: 'Obsidian', labelAr: 'أوبسيديان' },
];

const VARIANT_OPTIONS: {
  key: HomepageCriteriaVariant;
  labelFa: string;
  labelEn: string;
  labelAr: string;
}[] = [
  { key: 'default', labelFa: 'استاندارد', labelEn: 'Default', labelAr: 'قياسي' },
  { key: 'spotlight', labelFa: 'برجسته', labelEn: 'Spotlight', labelAr: 'مميز' },
  { key: 'bordered', labelFa: 'قاب‌دار', labelEn: 'Bordered', labelAr: 'مؤطر' },
];

function emptyLocalized(): LocalizedText {
  return { fa: '', en: '', ar: '' };
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const copy = [...list];
  const [picked] = copy.splice(from, 1);
  copy.splice(to, 0, picked);
  return copy;
}

export function AdminHomepageContentTab({
  products,
  onPublished,
  onContactSaved,
}: AdminHomepageContentTabProps) {
  const { locale } = useLocale();
  const [section, setSection] = useState<SectionKey>('hero');
  const [editLocale, setEditLocale] = useState<Locale>(locale);
  const [showAllLangs, setShowAllLangs] = useState(false);

  const [draft, setDraft] = useState<Omit<HomepageContent, 'updatedAt'>>(() =>
    homepageContentService.createEmpty()
  );
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Accordion & safe delete confirmations
  const [openBranchId, setOpenBranchId] = useState<string | null>(null);
  const [openCriteriaId, setOpenCriteriaId] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');

  const loadContent = useCallback(async () => {
    setLoadStatus('loading');
    setLoadError(null);
    setFeedback(null);
    try {
      const { content, exists } = await homepageContentService.getWithMeta();
      if (exists && content) {
        const { updatedAt, ...rest } = content;
        setDraft(rest);
        setLastUpdatedAt(updatedAt);
        setLoadStatus('ready');
      } else {
        setDraft(homepageContentService.createEmpty());
        setLastUpdatedAt('');
        setLoadStatus('empty');
      }
      setHasLoadedOnce(true);
      setIsDirty(false);
      setLoadError(null);
    } catch (err) {
      // Never wipe draft on read error; disable save to protect existing data
      setLoadError(
        formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'خطا در بارگذاری محتوای صفحه اصلی از پایگاه داده. برای محافظت از داده‌های فعلی، ذخیره موقتاً غیرفعال است.',
            'Failed to load homepage content from the database. Saving is disabled to protect existing data.',
            'تعذر تحميل محتوى الصفحة الرئيسية من قاعدة البيانات. تم تعطيل الحفظ لحماية البيانات الحالية.'
          )
        )
      );
      setLoadStatus('error');
    }
  }, [locale]);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  const updateDraft = useCallback(
    (updater: (prev: Omit<HomepageContent, 'updatedAt'>) => Omit<HomepageContent, 'updatedAt'>) => {
      setDraft((prev) => updater(prev));
      setIsDirty(true);
      setFeedback(null);
    },
    []
  );

  const validationErrors = useMemo(() => validateHomepageContent(draft), [draft]);
  const canSave =
    hasLoadedOnce &&
    loadStatus !== 'loading' &&
    loadStatus !== 'error' &&
    !saving &&
    validationErrors.length === 0;

  const handleLoadSeed = () => {
    setDraft(structuredClone(DEFAULT_HOMEPAGE_SEED));
    setIsDirty(true);
    setFeedback({
      type: 'ok',
      text: tr(
        locale,
        'قالب اولیه در پیش‌نویس بارگذاری شد. پس از بررسی یا ویرایش، روی «ذخیره و انتشار» کلیک کنید تا در پایگاه داده ثبت شود.',
        'Initial template loaded into draft. Review or edit, then click "Save & Publish" to persist it to Firestore.',
        'تم تحميل القالب الأولي في المسودة. راجع أو عدّل ثم اضغط «حفظ ونشر» لتثبيته في قاعدة البيانات.'
      ),
    });
  };

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await homepageContentService.save(draft);
      const { updatedAt, ...rest } = saved;
      setDraft(rest);
      setLastUpdatedAt(updatedAt);
      setLoadStatus('ready');
      setIsDirty(false);
      await onPublished();
      setFeedback({
        type: 'ok',
        text: tr(
          locale,
          'تغییرات با موفقیت ذخیره و در صفحه اصلی منتشر شد.',
          'Homepage content saved and published live.',
          'تم حفظ محتوى الصفحة الرئيسية ونشره بنجاح.'
        ),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatAdminFirestoreError(
          err,
          locale,
          tr(
            locale,
            'ذخیره تغییرات ناموفق بود. لطفاً اتصال اینترنت و دسترسی مدیر را بررسی کنید.',
            'Failed to save changes. Please verify your connection and admin permissions.',
            'تعذر حفظ التغييرات. تحقق من الاتصال وصلاحيات المدير.'
          )
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  // Product picker helpers
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const selectedProductIds = draft.featured.productIds;
  const availableProducts = useMemo(() => {
    const selectedSet = new Set(selectedProductIds);
    const term = productSearch.trim().toLowerCase();
    return products
      .filter((p) => !selectedSet.has(p.id))
      .filter((p) => {
        if (!term) return true;
        return [p.sku, p.name.fa, p.name.en, p.name.ar]
          .some((s) => s.toLowerCase().includes(term));
      });
  }, [products, selectedProductIds, productSearch]);

  const sections: { key: SectionKey; label: string; icon: typeof LayoutTemplate; count?: number }[] = [
    {
      key: 'hero',
      label: tr(locale, 'بنر اصلی و نمایش معماری', 'Hero & Banner', 'البانر الرئيسي'),
      icon: LayoutTemplate,
    },
    {
      key: 'featured',
      label: tr(locale, 'آثار برگزیده', 'Featured Products', 'الأعمال المختارة'),
      icon: Star,
      count: draft.featured.productIds.length,
    },
    {
      key: 'branches',
      label: tr(locale, 'شاخه‌های فرش اصیل', 'Carpet Branches', 'فئات السجاد'),
      icon: Grid2x2,
      count: draft.branches.items.length,
    },
    {
      key: 'criteria',
      label: tr(locale, 'معیارهای ماندگاری', 'Selection Criteria', 'معايير الأصالة'),
      icon: ShieldCheck,
      count: draft.criteria.items.length,
    },
    {
      key: 'contact',
      label: tr(locale, 'اطلاعات تماس فروشگاه', 'Store Contact', 'بيانات التواصل'),
      icon: Phone,
    },
  ];

  const isCmsEditable = hasLoadedOnce && loadStatus !== 'loading' && loadStatus !== 'error';

  return (
    <div className="space-y-6">
      {/* Header & Unified Section Navigation */}
      <div className="border border-[#D6D1C6] bg-[#FAF9F6] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="font-display text-[24px] text-[#141413]">
              {tr(
                locale,
                'مدیریت یکپارچه محتوای صفحه اصلی',
                'Homepage & Content Manager',
                'إدارة محتوى الصفحة الرئيسية'
              )}
            </h3>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-[1.8] text-[#58554F]">
              {tr(
                locale,
                'تمام بخش‌های صفحه اصلی به‌صورت مستقیم از پایگاه داده خوانده می‌شوند و هیچ متن ثابتی جایگزین تغییرات ذخیره‌شده شما نخواهد شد.',
                'Every homepage section reads strictly from Firestore with zero hardcoded overrides replacing your saved content.',
                'تُقرأ جميع أقسام الصفحة الرئيسية مباشرة من قاعدة البيانات دون أي نصوص ثابتة تتجاوز تغييراتك المحفوظة.'
              )}
            </p>
          </div>

          {/* Language Switcher for CMS fields */}
          {section !== 'contact' && (
            <div className="flex flex-wrap items-center gap-1.5 border border-[#D6D1C6] bg-[#F3F1EC] p-1">
              {(['fa', 'en', 'ar'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setShowAllLangs(false);
                    setEditLocale(lang);
                  }}
                  className={`min-h-[34px] cursor-pointer px-3 font-mono text-[11px] font-medium transition-colors ${
                    !showAllLangs && editLocale === lang
                      ? 'bg-[#141413] text-[#FAF9F6]'
                      : 'text-[#4F4B44] hover:text-[#141413]'
                  }`}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowAllLangs((v) => !v)}
                className={`min-h-[34px] cursor-pointer px-2.5 text-[11px] font-medium transition-colors ${
                  showAllLangs
                    ? 'bg-[#141413] text-[#FAF9F6]'
                    : 'text-[#4F4B44] hover:text-[#141413]'
                }`}
              >
                {tr(locale, 'همه زبان‌ها', 'All', 'الكل')}
              </button>
            </div>
          )}
        </div>

        {/* Grouped Minimal Monochrome Tabs */}
        <div className="mt-5 grid grid-cols-1 gap-2 border-t border-[#E5E1D8] pt-5 sm:grid-cols-2 lg:grid-cols-5">
          {sections.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSection(item.key);
                  setConfirmDeleteKey(null);
                }}
                className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 border px-3.5 text-start text-[12px] font-medium transition-colors ${
                  active
                    ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                    : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#141413] hover:border-[#9C815D]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`tabular-nums shrink-0 text-[11px] ${
                      active ? 'text-[#D6C19F]' : 'text-[#7A7368]'
                    }`}
                  >
                    {formatNumber(item.count, locale)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Store Contact Sub-tab */}
      {section === 'contact' ? (
        <AdminContactSettingsTab onSaved={onContactSaved} />
      ) : (
        <>
          {/* Sticky Save / Publish Action Bar */}
          <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 border border-[#D6D1C6] bg-[#FAF9F6]/95 px-4 py-3 backdrop-blur-sm">
            <div className="flex flex-wrap items-center gap-3 text-[12px]">
              {loadStatus === 'loading' && (
                <span className="inline-flex items-center gap-2 text-[#58554F]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#9C815D]" aria-hidden="true" />
                  {tr(locale, 'در حال بارگذاری محتوا...', 'Loading content...', 'جارٍ التحميل...')}
                </span>
              )}
              {loadStatus === 'ready' && !isDirty && (
                <span className="inline-flex items-center gap-1.5 text-[#2F5237]">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  {tr(locale, 'منتشرشده و هماهنگ', 'Published & synced', 'منشور ومتزامن')}
                </span>
              )}
              {isDirty && (
                <span className="border border-[#9C815D]/60 bg-[#F7F1E6] px-2.5 py-0.5 font-medium text-[#6B5335]">
                  {tr(locale, 'تغییرات ذخیره‌نشده', 'Unsaved draft changes', 'تغييرات غير محفوظة')}
                </span>
              )}
              {lastUpdatedAt && !isDirty && (
                <span className="text-[11px] text-[#7A7368]" dir="ltr">
                  {new Date(lastUpdatedAt).toLocaleString(
                    locale === 'fa' ? 'fa-IR' : locale === 'ar' ? 'ar' : 'en-US'
                  )}
                </span>
              )}
              {validationErrors.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#7A3530]">
                  <AlertCircle className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  {tr(
                    locale,
                    `${formatNumber(validationErrors.length, locale)} خطای اعتبارسنجی`,
                    `${validationErrors.length} validation issue(s)`,
                    `${formatNumber(validationErrors.length, locale)} أخطاء في التحقق`
                  )}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {loadStatus === 'empty' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleLoadSeed}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 border border-[#9C815D] bg-[#F7F1E6] px-4 text-[12px] font-medium text-[#5E492D] transition-colors hover:bg-[#9C815D] hover:text-[#FAF9F6] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                  <span>
                    {tr(
                      locale,
                      'بارگذاری محتوای اولیه',
                      'Load initial template',
                      'تحميل القالب الأولي'
                    )}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={loadStatus === 'loading' || saving}
                onClick={() => void loadContent()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 border border-[#D6D1C6] bg-[#FFFFFF] px-3.5 text-[12px] font-medium text-[#141413] hover:border-[#141413] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadStatus === 'loading' ? 'animate-spin' : ''}`}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>{tr(locale, 'بازخوانی', 'Reload', 'إعادة تحميل')}</span>
              </button>

              <button
                type="button"
                disabled={!canSave}
                onClick={() => void handleSave()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 border border-[#141413] bg-[#141413] px-5 text-[12px] font-medium text-[#FAF9F6] transition-colors hover:border-[#7B6343] hover:bg-[#7B6343] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                )}
                <span>
                  {saving
                    ? tr(locale, 'در حال ذخیره...', 'Saving...', 'جارٍ الحفظ...')
                    : tr(locale, 'ذخیره و انتشار', 'Save & Publish', 'حفظ ونشر')}
                </span>
              </button>
            </div>
          </div>

          {/* Load Error Banner */}
          {loadStatus === 'error' && loadError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 border border-[#D8B9B6] bg-[#FAF4F3] p-4 text-[13px] text-[#7A3530]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
              <span>{loadError}</span>
            </div>
          )}

          {/* Empty / Unconfigured Notice */}
          {loadStatus === 'empty' && !isDirty && (
            <div className="flex items-start gap-2.5 border border-[#9C815D]/50 bg-[#F7F1E6] p-4 text-[13px] text-[#5E492D]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
              <span>
                {tr(
                  locale,
                  'سند محتوای صفحه اصلی (settings/homepageContent) هنوز در پایگاه داده ایجاد نشده است. می‌توانید فرم‌ها را از ابتدا پر کنید یا با دکمه «بارگذاری محتوای اولیه» متن‌های پایه را در پیش‌نویس بیاورید و ذخیره کنید.',
                  'The settings/homepageContent document does not exist in Firestore yet. Fill in the sections manually or click "Load initial template" to review and publish baseline copy.',
                  'مستند محتوى الصفحة الرئيسية غير موجود بعد. يمكنك التعبئة يدوياً أو الضغط على «تحميل القالب الأولي» للمراجعة والنشر.'
                )}
              </span>
            </div>
          )}

          {/* Save Feedback Banner */}
          {feedback && (
            <div
              role={feedback.type === 'err' ? 'alert' : 'status'}
              className={`flex items-center gap-2.5 border px-4 py-3 text-[13px] ${
                feedback.type === 'ok'
                  ? 'border-[#547A5D]/40 bg-[#EFF5F0] text-[#2F5237]'
                  : 'border-[#D8B9B6] bg-[#FAF4F3] text-[#7A3530]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.6} />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Validation Summary */}
          {validationErrors.length > 0 && (
            <div
              role="alert"
              className="border border-[#D8B9B6] bg-[#FAF4F3] p-4 text-[12px] text-[#7A3530]"
            >
              <p className="font-semibold">
                {tr(
                  locale,
                  'لطفاً پیش از انتشار، موارد زیر را اصلاح کنید:',
                  'Please fix the following before publishing:',
                  'يرجى تصحيح الملاحظات التالية قبل النشر:'
                )}
              </p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                {validationErrors.map((err, i) => (
                  <li key={`${err.code}-${i}`}>
                    <span className="font-mono text-[11px]">[{err.section}]</span> {err.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <fieldset disabled={!isCmsEditable} className="space-y-6 disabled:opacity-65">
            {/* =================================================================
                SECTION 1: HERO / EDITORIAL BANNER
               ================================================================= */}
            {section === 'hero' && (
              <div className="space-y-6 border border-[#D6D1C6] bg-[#FAF9F6] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                  <div>
                    <h4 className="text-[16px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        'بنر اصلی و نمایش معماری',
                        'Editorial Banner / Architecture Showcase',
                        'البانر الرئيسي والعرض المعماري'
                      )}
                    </h4>
                    <p className="mt-1 text-[12px] text-[#6B655B]">
                      {tr(
                        locale,
                        'امکان زمان‌بندی نمایش، ویرایش متون، تصویر پس‌زمینه، زیرنویس و دکمه‌های فراخوان.',
                        'Supports periodic rotation via active/scheduled/inactive status, imagery, caption, and CTAs.',
                        'يدعم الجدولة الزمنية والنصوص وصورة الخلفية والتعليق وأزرار الإجراء.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-[12px] font-medium text-[#3F3C36]" htmlFor="hero-status">
                      {tr(locale, 'وضعیت نمایش:', 'Status:', 'الحالة:')}
                    </label>
                    <select
                      id="hero-status"
                      value={draft.hero.status}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, status: e.target.value as HomepageHeroStatus },
                        }))
                      }
                      className="min-h-[38px] border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                    >
                      <option value="active">{tr(locale, 'فعال', 'Active', 'نشط')}</option>
                      <option value="scheduled">{tr(locale, 'زمان‌بندی‌شده', 'Scheduled', 'مجدول')}</option>
                      <option value="inactive">{tr(locale, 'غیرفعال', 'Inactive', 'غير نشط')}</option>
                    </select>
                  </div>
                </div>

                {draft.hero.status === 'scheduled' && (
                  <div className="grid grid-cols-1 gap-4 border border-[#9C815D]/40 bg-[#F7F1E6]/50 p-4 sm:grid-cols-2">
                    <label className="space-y-1 text-[12px]">
                      <span className="font-medium text-[#3F3C36]">
                        {tr(locale, 'شروع نمایش (اختیاری)', 'Publish at (optional)', 'تاريخ البدء')}
                      </span>
                      <input
                        type="datetime-local"
                        dir="ltr"
                        value={draft.hero.publishAt ? draft.hero.publishAt.slice(0, 16) : ''}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            hero: {
                              ...prev.hero,
                              publishAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                            },
                          }))
                        }
                        className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1 text-[12px]">
                      <span className="font-medium text-[#3F3C36]">
                        {tr(locale, 'پایان نمایش (اختیاری)', 'Expire at (optional)', 'تاريخ الانتهاء')}
                      </span>
                      <input
                        type="datetime-local"
                        dir="ltr"
                        value={draft.hero.expireAt ? draft.hero.expireAt.slice(0, 16) : ''}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            hero: {
                              ...prev.hero,
                              expireAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                            },
                          }))
                        }
                        className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                <LocalizedFieldInputs
                  label={tr(locale, 'عنوان کوچک بالا (Eyebrow / Kicker)', 'Eyebrow / Kicker', 'العنوان الفرعي العلوي')}
                  value={draft.hero.kicker}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={140}
                  onChange={(kicker) => updateDraft((p) => ({ ...p, hero: { ...p.hero, kicker } }))}
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'تیتر اصلی بنر (Heading)', 'Main Heading', 'العنوان الرئيسي')}
                  value={draft.hero.heading}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={240}
                  onChange={(heading) => updateDraft((p) => ({ ...p, hero: { ...p.hero, heading } }))}
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'متن توضیحی (Body copy)', 'Body Copy', 'النص التوضيحي')}
                  value={draft.hero.body}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  multiline
                  rows={3}
                  maxLength={1200}
                  onChange={(body) => updateDraft((p) => ({ ...p, hero: { ...p.hero, body } }))}
                />

                <HomepageImageUploader
                  section="hero"
                  imageUrl={draft.hero.imageUrl}
                  storagePath={draft.hero.imageStoragePath}
                  aspectHint={tr(
                    locale,
                    'نسبت پیشنهادی: ۱۶:۹ افقی (حداقل ۱۹۲۰×۱۰۸۰)',
                    'Recommended ratio: 16:9 landscape (min 1920×1080)',
                    'النسبة المقترحة: 16:9 أفقية'
                  )}
                  aspectClassName="aspect-[16/9]"
                  onChange={({ imageUrl, imageStoragePath }) =>
                    updateDraft((p) => ({
                      ...p,
                      hero: { ...p.hero, imageUrl, imageStoragePath },
                    }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'متن جایگزین تصویر (Alt text)', 'Image Alt Text', 'النص البديل للصورة')}
                  value={draft.hero.imageAlt}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={220}
                  onChange={(imageAlt) =>
                    updateDraft((p) => ({ ...p, hero: { ...p.hero, imageAlt } }))
                  }
                />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="text-[12px] font-medium text-[#3F3C36]">
                      {tr(
                        locale,
                        'نشانی ویدیوی پس‌زمینه (اختیاری)',
                        'Background Video URL (optional)',
                        'رابط فيديو الخلفية (اختياري)'
                      )}
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.hero.videoUrl}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, hero: { ...p.hero, videoUrl: e.target.value } }))
                      }
                      placeholder="/assets/videos/aria-hero-carpet.mp4"
                      className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 font-mono text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                    />
                  </div>

                  <LocalizedFieldInputs
                    label={tr(locale, 'زیرنویس / کپشن پایین بنر', 'Caption / Subtext', 'التعليق أسفل البانر')}
                    value={draft.hero.caption}
                    activeLocale={editLocale}
                    showAllLangs={false}
                    maxLength={200}
                    onChange={(caption) =>
                      updateDraft((p) => ({ ...p, hero: { ...p.hero, caption } }))
                    }
                  />
                </div>

                {/* CTAs */}
                <div className="grid grid-cols-1 gap-5 border-t border-[#E5E1D8] pt-5 md:grid-cols-2">
                  <div className="space-y-3">
                    <LocalizedFieldInputs
                      label={tr(locale, 'متن دکمه اصلی (Primary CTA)', 'Primary CTA Label', 'نص الزر الرئيسي')}
                      value={draft.hero.ctaLabel}
                      activeLocale={editLocale}
                      showAllLangs={showAllLangs}
                      maxLength={80}
                      onChange={(ctaLabel) =>
                        updateDraft((p) => ({ ...p, hero: { ...p.hero, ctaLabel } }))
                      }
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.hero.ctaUrl}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, hero: { ...p.hero, ctaUrl: e.target.value } }))
                      }
                      placeholder="#collections or /shop"
                      className="min-h-[38px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 font-mono text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-3">
                    <LocalizedFieldInputs
                      label={tr(locale, 'متن لینک دوم (Secondary CTA)', 'Secondary CTA Label', 'نص الرابط الثانوي')}
                      value={draft.hero.secondaryCtaLabel}
                      activeLocale={editLocale}
                      showAllLangs={showAllLangs}
                      maxLength={80}
                      onChange={(secondaryCtaLabel) =>
                        updateDraft((p) => ({ ...p, hero: { ...p.hero, secondaryCtaLabel } }))
                      }
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.hero.secondaryCtaUrl}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          hero: { ...p.hero, secondaryCtaUrl: e.target.value },
                        }))
                      }
                      placeholder="#craftsmanship"
                      className="min-h-[38px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 font-mono text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                    />
                  </div>
                </div>

                {/* House Standards Strip Repeater */}
                <div className="space-y-3 border-t border-[#E5E1D8] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-[13px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        'نوار استانداردهای زیر بنر (حداکثر ۶ مورد)',
                        'Bottom Standards Strip (max 6)',
                        'شريط المعايير أسفل البانر'
                      )}
                    </h5>
                    <button
                      type="button"
                      disabled={draft.hero.standards.length >= MAX_HERO_STANDARDS}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          hero: {
                            ...p.hero,
                            standards: [
                              ...p.hero.standards,
                              { id: makeId('std'), title: emptyLocalized(), description: emptyLocalized() },
                            ],
                          },
                        }))
                      }
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 border border-[#141413] px-3 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>{tr(locale, 'افزودن مورد', 'Add item', 'إضافة عنصر')}</span>
                    </button>
                  </div>

                  {draft.hero.standards.map((std, idx) => (
                    <div
                      key={std.id}
                      className="space-y-3 border border-[#E2DED5] bg-[#FFFFFF] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums text-[12px] font-medium text-[#6B655B]">
                          #{formatNumber(idx + 1, locale)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                hero: {
                                  ...p.hero,
                                  standards: moveItem(p.hero.standards, idx, idx - 1),
                                },
                              }))
                            }
                            aria-label="Move up"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draft.hero.standards.length - 1}
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                hero: {
                                  ...p.hero,
                                  standards: moveItem(p.hero.standards, idx, idx + 1),
                                },
                              }))
                            }
                            aria-label="Move down"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {confirmDeleteKey === `std:${std.id}` ? (
                            <span className="flex items-center gap-1.5 border border-[#D8B9B6] bg-[#FAF4F3] px-2 py-1 text-[11px] text-[#7A3530]">
                              <button
                                type="button"
                                onClick={() => {
                                  updateDraft((p) => ({
                                    ...p,
                                    hero: {
                                      ...p.hero,
                                      standards: p.hero.standards.filter((x) => x.id !== std.id),
                                    },
                                  }));
                                  setConfirmDeleteKey(null);
                                }}
                                className="cursor-pointer font-semibold underline"
                              >
                                {tr(locale, 'تأیید حذف', 'Confirm', 'تأكيد')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="cursor-pointer text-[#58554F]"
                              >
                                {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`std:${std.id}`)}
                              aria-label="Delete"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <LocalizedFieldInputs
                        label={tr(locale, 'عنوان', 'Title', 'العنوان')}
                        value={std.title}
                        activeLocale={editLocale}
                        showAllLangs={showAllLangs}
                        maxLength={140}
                        onChange={(title) =>
                          updateDraft((p) => ({
                            ...p,
                            hero: {
                              ...p.hero,
                              standards: p.hero.standards.map((x) =>
                                x.id === std.id ? { ...x, title } : x
                              ),
                            },
                          }))
                        }
                      />
                      <LocalizedFieldInputs
                        label={tr(locale, 'توضیح کوتاه', 'Description', 'الوصف')}
                        value={std.description}
                        activeLocale={editLocale}
                        showAllLangs={showAllLangs}
                        maxLength={400}
                        onChange={(description) =>
                          updateDraft((p) => ({
                            ...p,
                            hero: {
                              ...p.hero,
                              standards: p.hero.standards.map((x) =>
                                x.id === std.id ? { ...x, description } : x
                              ),
                            },
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* =================================================================
                SECTION 2: FEATURED / BESTSELLING STORE SELECTION
               ================================================================= */}
            {section === 'featured' && (
              <div className="space-y-6 border border-[#D6D1C6] bg-[#FAF9F6] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                  <div>
                    <h4 className="text-[16px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        'آثار برگزیده آریا کارپت',
                        'Featured / Bestselling Store Selection',
                        'مجموعة آريا كاربت المختارة'
                      )}
                    </h4>
                    <p className="mt-1 text-[12px] text-[#6B655B]">
                      {tr(
                        locale,
                        'محصولات این بخش فقط بر اساس انتخاب و ترتیب دستی شما نمایش داده می‌شوند. اگر فهرست خالی باشد، پیام خالی‌بودن زیر نمایش داده خواهد شد.',
                        'Only the exact products you pick and order here are displayed. When empty, your explicit empty-state message renders.',
                        'تُعرض المنتجات التي تختارها وترتبها يدوياً فقط، مع رسالة حالة فارغة صريحة عند عدم الاختيار.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        featured: { ...p.featured, enabled: !p.featured.enabled },
                      }))
                    }
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-2 border px-3.5 text-[12px] font-medium ${
                      draft.featured.enabled
                        ? 'border-[#547A5D]/50 bg-[#EFF5F0] text-[#2F5237]'
                        : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#58554F]'
                    }`}
                  >
                    {draft.featured.enabled ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {draft.featured.enabled
                        ? tr(locale, 'نمایش در صفحه اصلی: فعال', 'Visible on homepage', 'ظاهر في الرئيسية')
                        : tr(locale, 'مخفی در صفحه اصلی', 'Hidden', 'مخفي')}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <LocalizedFieldInputs
                    label={tr(locale, 'عنوان کوچک بالا (Kicker)', 'Kicker', 'العنوان العلوي')}
                    value={draft.featured.kicker}
                    activeLocale={editLocale}
                    showAllLangs={showAllLangs}
                    maxLength={140}
                    onChange={(kicker) =>
                      updateDraft((p) => ({ ...p, featured: { ...p.featured, kicker } }))
                    }
                  />
                  <LocalizedFieldInputs
                    label={tr(locale, 'متن دکمه مشاهده همه', 'CTA Label', 'نص زر عرض الكل')}
                    value={draft.featured.ctaLabel}
                    activeLocale={editLocale}
                    showAllLangs={showAllLangs}
                    maxLength={80}
                    onChange={(ctaLabel) =>
                      updateDraft((p) => ({ ...p, featured: { ...p.featured, ctaLabel } }))
                    }
                  />
                </div>

                <LocalizedFieldInputs
                  label={tr(locale, 'عنوان بخش', 'Section Title', 'عنوان القسم')}
                  value={draft.featured.title}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={200}
                  onChange={(title) =>
                    updateDraft((p) => ({ ...p, featured: { ...p.featured, title } }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'زیرعنوان / توضیح بخش', 'Subtitle / Description', 'الوصف')}
                  value={draft.featured.subtitle}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  multiline
                  rows={2}
                  maxLength={600}
                  onChange={(subtitle) =>
                    updateDraft((p) => ({ ...p, featured: { ...p.featured, subtitle } }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(
                    locale,
                    'پیام وضعیت خالی (وقتی محصولی انتخاب نشده است)',
                    'Explicit Empty-State Message',
                    'رسالة الحالة الفارغة'
                  )}
                  value={draft.featured.emptyMessage}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  multiline
                  rows={2}
                  maxLength={400}
                  onChange={(emptyMessage) =>
                    updateDraft((p) => ({ ...p, featured: { ...p.featured, emptyMessage } }))
                  }
                />

                {/* Selected Products List */}
                <div className="space-y-3 border-t border-[#E5E1D8] pt-5">
                  <div className="flex items-center justify-between">
                    <h5 className="text-[13px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        `محصولات انتخاب‌شده (${formatNumber(selectedProductIds.length, locale)} / ${formatNumber(MAX_FEATURED_PRODUCTS, locale)})`,
                        `Selected Products (${selectedProductIds.length} / ${MAX_FEATURED_PRODUCTS})`,
                        `المنتجات المختارة (${formatNumber(selectedProductIds.length, locale)} / ${formatNumber(MAX_FEATURED_PRODUCTS, locale)})`
                      )}
                    </h5>
                  </div>

                  {selectedProductIds.length === 0 ? (
                    <div className="border border-dashed border-[#C7C1B5] bg-[#FFFFFF] p-6 text-center text-[13px] text-[#6B655B]">
                      {tr(
                        locale,
                        'هنوز هیچ محصولی برای نمایش در بخش آثار برگزیده انتخاب نشده است.',
                        'No products selected yet. Add products from the catalog list below.',
                        'لم يتم اختيار أي منتج بعد. أضف منتجات من القائمة أدناه.'
                      )}
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {selectedProductIds.map((pid, idx) => {
                        const prod = productById.get(pid);
                        const confirmKey = `unlink:${pid}`;
                        return (
                          <li
                            key={pid}
                            className="flex flex-wrap items-center justify-between gap-3 border border-[#D6D1C6] bg-[#FFFFFF] p-3"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="tabular-nums w-6 shrink-0 text-[12px] font-medium text-[#7A7368]">
                                {formatNumber(idx + 1, locale)}
                              </span>
                              {prod?.mainImageUrl ? (
                                <img
                                  src={prod.mainImageUrl}
                                  alt=""
                                  className="h-12 w-12 shrink-0 border border-[#E5E1D8] object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="h-12 w-12 shrink-0 border border-[#E5E1D8] bg-[#ECE9E2]" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-[#141413]">
                                  {prod
                                    ? getStrictLocalizedText(prod.name, locale, prod.sku)
                                    : tr(
                                        locale,
                                        `محصول ناموجود (${pid})`,
                                        `Missing product (${pid})`,
                                        `منتج غير موجود (${pid})`
                                      )}
                                </p>
                                <p dir="ltr" className="font-mono text-[11px] text-[#7A7368]">
                                  {prod?.sku ?? pid}
                                  {prod && !prod.isActive ? ' · DRAFT' : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    featured: {
                                      ...p.featured,
                                      productIds: moveItem(p.featured.productIds, idx, idx - 1),
                                    },
                                  }))
                                }
                                aria-label="Move up"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === selectedProductIds.length - 1}
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    featured: {
                                      ...p.featured,
                                      productIds: moveItem(p.featured.productIds, idx, idx + 1),
                                    },
                                  }))
                                }
                                aria-label="Move down"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              {confirmDeleteKey === confirmKey ? (
                                <span className="flex items-center gap-1.5 border border-[#D8B9B6] bg-[#FAF4F3] px-2 py-1 text-[11px] text-[#7A3530]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDraft((p) => ({
                                        ...p,
                                        featured: {
                                          ...p.featured,
                                          productIds: p.featured.productIds.filter((id) => id !== pid),
                                        },
                                      }));
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="cursor-pointer font-semibold underline"
                                  >
                                    {tr(locale, 'تأیید حذف', 'Remove', 'تأكيد')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="cursor-pointer text-[#58554F]"
                                  >
                                    {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(confirmKey)}
                                  aria-label="Remove product"
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Add Product Search & Picker */}
                <div className="space-y-3 border-t border-[#E5E1D8] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h5 className="text-[13px] font-semibold text-[#141413]">
                      {tr(locale, 'افزودن محصول از کاتالوگ', 'Add Product from Catalog', 'إضافة منتج من الكتالوج')}
                    </h5>
                    <div className="relative w-full max-w-xs">
                      <Search className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6B655B]" />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder={tr(locale, 'جست‌وجو نام یا SKU...', 'Search name or SKU...', 'ابحث بالاسم أو SKU...')}
                        className="min-h-[38px] w-full border border-[#D6D1C6] bg-[#FFFFFF] py-1.5 ps-9 pe-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                      />
                    </div>
                  </div>

                  {products.length === 0 ? (
                    <p className="text-[12px] text-[#6B655B]">
                      {tr(
                        locale,
                        'هنوز محصولی در فروشگاه ثبت نشده است. پس از افزودن محصول در تب «مدیریت فرش‌ها»، می‌توانید آن را اینجا انتخاب کنید.',
                        'No products exist in the catalog yet. Add products under Carpet Management to curate them here.',
                        'لا توجد منتجات في الكتالوج بعد. أضف منتجات من تبويب إدارة السجاد أولاً.'
                      )}
                    </p>
                  ) : availableProducts.length === 0 ? (
                    <p className="text-[12px] text-[#6B655B]">
                      {tr(
                        locale,
                        'محصول دیگری مطابق جست‌وجو یافت نشد.',
                        'No remaining products match your search.',
                        'لا توجد منتجات أخرى مطابقة للبحث.'
                      )}
                    </p>
                  ) : (
                    <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto md:grid-cols-2">
                      {availableProducts.slice(0, 40).map((prod) => (
                        <div
                          key={prod.id}
                          className="flex items-center justify-between gap-2 border border-[#E2DED5] bg-[#FFFFFF] p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {prod.mainImageUrl ? (
                              <img
                                src={prod.mainImageUrl}
                                alt=""
                                className="h-10 w-10 shrink-0 border border-[#E5E1D8] object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="h-10 w-10 shrink-0 border border-[#E5E1D8] bg-[#ECE9E2]" />
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-[#141413]">
                                {getStrictLocalizedText(prod.name, locale, prod.sku)}
                              </p>
                              <p dir="ltr" className="font-mono text-[10px] text-[#7A7368]">
                                {prod.sku}
                                {!prod.isActive ? ' · DRAFT' : ''}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={selectedProductIds.length >= MAX_FEATURED_PRODUCTS}
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                featured: {
                                  ...p.featured,
                                  productIds: [...p.featured.productIds, prod.id],
                                },
                              }))
                            }
                            className="inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 border border-[#141413] px-2.5 text-[11px] font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6] disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                            <span>{tr(locale, 'افزودن', 'Add', 'إضافة')}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =================================================================
                SECTION 3: AUTHENTIC CARPET BRANCHES EXPLORER
               ================================================================= */}
            {section === 'branches' && (
              <div className="space-y-6 border border-[#D6D1C6] bg-[#FAF9F6] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                  <div>
                    <h4 className="text-[16px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        'کاوش در شاخه‌های فرش اصیل',
                        'Authentic Carpet Branches Explorer',
                        'استكشاف فئات السجاد الأصيل'
                      )}
                    </h4>
                    <p className="mt-1 text-[12px] text-[#6B655B]">
                      {tr(
                        locale,
                        'افزودن، ویرایش، مرتب‌سازی، فعال/غیرفعال‌سازی و حذف ایمن هر شاخه با آپلود تصویر اختصاصی.',
                        'Add, edit, reorder, enable/disable, and safely delete carpet branches with dedicated image uploads.',
                        'إضافة وتعديل وترتيب وتفعيل/إخفاء وحذف آمن لكل فئة مع رفع صورة مخصصة.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        branches: { ...p.branches, enabled: !p.branches.enabled },
                      }))
                    }
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-2 border px-3.5 text-[12px] font-medium ${
                      draft.branches.enabled
                        ? 'border-[#547A5D]/50 bg-[#EFF5F0] text-[#2F5237]'
                        : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#58554F]'
                    }`}
                  >
                    {draft.branches.enabled ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {draft.branches.enabled
                        ? tr(locale, 'نمایش بخش: فعال', 'Visible', 'ظاهر')
                        : tr(locale, 'مخفی', 'Hidden', 'مخفي')}
                    </span>
                  </button>
                </div>

                {/* Section Header Fields */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <LocalizedFieldInputs
                    label={tr(locale, 'عنوان کوچک بالا (Kicker)', 'Kicker', 'العنوان العلوي')}
                    value={draft.branches.kicker}
                    activeLocale={editLocale}
                    showAllLangs={showAllLangs}
                    maxLength={140}
                    onChange={(kicker) =>
                      updateDraft((p) => ({ ...p, branches: { ...p.branches, kicker } }))
                    }
                  />
                  <LocalizedFieldInputs
                    label={tr(locale, 'برچسب تب «همه»', 'All-filter Tab Label', 'عنوان تبويب الكل')}
                    value={draft.branches.allFilterLabel}
                    activeLocale={editLocale}
                    showAllLangs={showAllLangs}
                    maxLength={80}
                    onChange={(allFilterLabel) =>
                      updateDraft((p) => ({ ...p, branches: { ...p.branches, allFilterLabel } }))
                    }
                  />
                </div>

                <LocalizedFieldInputs
                  label={tr(locale, 'عنوان بخش', 'Section Title', 'عنوان القسم')}
                  value={draft.branches.title}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={200}
                  onChange={(title) =>
                    updateDraft((p) => ({ ...p, branches: { ...p.branches, title } }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'توضیح بخش', 'Subtitle', 'الوصف')}
                  value={draft.branches.subtitle}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  multiline
                  rows={2}
                  maxLength={600}
                  onChange={(subtitle) =>
                    updateDraft((p) => ({ ...p, branches: { ...p.branches, subtitle } }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'پیام حالت خالی', 'Empty-state Message', 'رسالة الحالة الفارغة')}
                  value={draft.branches.emptyMessage}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={400}
                  onChange={(emptyMessage) =>
                    updateDraft((p) => ({ ...p, branches: { ...p.branches, emptyMessage } }))
                  }
                />

                {/* Branches Repeater */}
                <div className="space-y-3 border-t border-[#E5E1D8] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-[13px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        `فهرست شاخه‌ها (${formatNumber(draft.branches.items.length, locale)} / ${formatNumber(MAX_BRANCH_ITEMS, locale)})`,
                        `Branches (${draft.branches.items.length} / ${MAX_BRANCH_ITEMS})`,
                        `الفئات (${formatNumber(draft.branches.items.length, locale)} / ${formatNumber(MAX_BRANCH_ITEMS, locale)})`
                      )}
                    </h5>
                    <button
                      type="button"
                      disabled={draft.branches.items.length >= MAX_BRANCH_ITEMS}
                      onClick={() => {
                        const newItem: HomepageBranchItem = {
                          id: makeId('branch'),
                          title: { fa: 'شاخه جدید', en: 'New branch', ar: 'فئة جديدة' },
                          tag: emptyLocalized(),
                          categoryKey: 'classical',
                          description: emptyLocalized(),
                          imageUrl: '',
                          imageStoragePath: '',
                          imageAlt: emptyLocalized(),
                          tone: 'travertine',
                          ctaLabel: {
                            fa: 'مشاهده جزئیات مجموعه',
                            en: 'View collection details',
                            ar: 'عرض تفاصيل المجموعة',
                          },
                          targetUrl: '',
                          plannedFields: [],
                          sortOrder: draft.branches.items.length,
                          enabled: true,
                        };
                        updateDraft((p) => ({
                          ...p,
                          branches: {
                            ...p.branches,
                            items: [...p.branches.items, newItem],
                          },
                        }));
                        setOpenBranchId(newItem.id);
                      }}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#141413] bg-[#141413] px-3.5 text-[12px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{tr(locale, 'افزودن شاخه', 'Add branch', 'إضافة فئة')}</span>
                    </button>
                  </div>

                  {draft.branches.items.length === 0 ? (
                    <div className="border border-dashed border-[#C7C1B5] bg-[#FFFFFF] p-6 text-center text-[13px] text-[#6B655B]">
                      {tr(locale, 'هنوز شاخه‌ای ثبت نشده است.', 'No branches added yet.', 'لا توجد فئات بعد.')}
                    </div>
                  ) : (
                    draft.branches.items.map((item, idx) => {
                      const isOpen = openBranchId === item.id;
                      const displayTitle =
                        item.title[locale] || item.title.fa || item.title.en || item.id;
                      const patchBranch = (patch: Partial<HomepageBranchItem>) =>
                        updateDraft((p) => ({
                          ...p,
                          branches: {
                            ...p.branches,
                            items: p.branches.items.map((b) =>
                              b.id === item.id ? { ...b, ...patch } : b
                            ),
                          },
                        }));

                      return (
                        <div
                          key={item.id}
                          className="border border-[#D6D1C6] bg-[#FFFFFF]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setOpenBranchId(isOpen ? null : item.id)}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-start"
                            >
                              {isOpen ? (
                                <ChevronUp className="h-4 w-4 shrink-0 text-[#6B655B]" />
                              ) : (
                                <ChevronDown className="h-4 w-4 shrink-0 text-[#6B655B]" />
                              )}
                              <span className="tabular-nums text-[12px] text-[#7A7368]">
                                {formatNumber(idx + 1, locale)}
                              </span>
                              <span className="truncate text-[13px] font-medium text-[#141413]">
                                {displayTitle}
                              </span>
                              {!item.enabled && (
                                <span className="border border-[#D6D1C6] bg-[#F3F1EC] px-2 py-0.5 text-[10px] text-[#6B655B]">
                                  {tr(locale, 'مخفی', 'Hidden', 'مخفي')}
                                </span>
                              )}
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => patchBranch({ enabled: !item.enabled })}
                                title={item.enabled ? 'Disable' : 'Enable'}
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413]"
                              >
                                {item.enabled ? (
                                  <Eye className="h-3.5 w-3.5 text-[#2F5237]" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5 text-[#7A7368]" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    branches: {
                                      ...p.branches,
                                      items: moveItem(p.branches.items, idx, idx - 1),
                                    },
                                  }))
                                }
                                aria-label="Move up"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draft.branches.items.length - 1}
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    branches: {
                                      ...p.branches,
                                      items: moveItem(p.branches.items, idx, idx + 1),
                                    },
                                  }))
                                }
                                aria-label="Move down"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              {confirmDeleteKey === `branch:${item.id}` ? (
                                <span className="flex items-center gap-1.5 border border-[#D8B9B6] bg-[#FAF4F3] px-2 py-1 text-[11px] text-[#7A3530]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDraft((p) => ({
                                        ...p,
                                        branches: {
                                          ...p.branches,
                                          items: p.branches.items.filter((b) => b.id !== item.id),
                                        },
                                      }));
                                      setConfirmDeleteKey(null);
                                      if (openBranchId === item.id) setOpenBranchId(null);
                                    }}
                                    className="cursor-pointer font-semibold underline"
                                  >
                                    {tr(locale, 'تأیید حذف', 'Delete', 'تأكيد')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="cursor-pointer text-[#58554F]"
                                  >
                                    {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`branch:${item.id}`)}
                                  aria-label="Delete branch"
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isOpen && (
                            <div className="space-y-4 border-t border-[#E5E1D8] bg-[#FAF9F6] p-4 sm:p-5">
                              <LocalizedFieldInputs
                                label={tr(locale, 'عنوان شاخه', 'Branch Title', 'عنوان الفئة')}
                                value={item.title}
                                activeLocale={editLocale}
                                showAllLangs={showAllLangs}
                                maxLength={160}
                                onChange={(title) => patchBranch({ title })}
                              />

                              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <LocalizedFieldInputs
                                  label={tr(locale, 'برچسب / دسته (Tag)', 'Category Tag', 'الوسم / الفئة')}
                                  value={item.tag}
                                  activeLocale={editLocale}
                                  showAllLangs={false}
                                  maxLength={80}
                                  onChange={(tag) => patchBranch({ tag })}
                                />
                                <label className="space-y-1.5 text-[12px]">
                                  <span className="font-medium text-[#3F3C36]">
                                    {tr(locale, 'کلید فیلتر (انگلیسی)', 'Filter Key (slug)', 'مفتاح التصفية')}
                                  </span>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={item.categoryKey}
                                    onChange={(e) => patchBranch({ categoryKey: e.target.value })}
                                    placeholder="classical"
                                    className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 font-mono text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                                  />
                                </label>
                                <label className="space-y-1.5 text-[12px]">
                                  <span className="font-medium text-[#3F3C36]">
                                    {tr(locale, 'رنگ قاب (وقتی تصویر ندارد)', 'Fallback Frame Tone', 'لون الإطار')}
                                  </span>
                                  <select
                                    value={item.tone}
                                    onChange={(e) =>
                                      patchBranch({ tone: e.target.value as HomepageFrameTone })
                                    }
                                    className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                                  >
                                    {TONE_OPTIONS.map((t) => (
                                      <option key={t.key} value={t.key}>
                                        {tr(locale, t.labelFa, t.labelEn, t.labelAr)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>

                              <LocalizedFieldInputs
                                label={tr(locale, 'توضیح کوتاه', 'Short Description', 'وصف قصير')}
                                value={item.description}
                                activeLocale={editLocale}
                                showAllLangs={showAllLangs}
                                multiline
                                rows={2}
                                maxLength={600}
                                onChange={(description) => patchBranch({ description })}
                              />

                              <HomepageImageUploader
                                section="branches"
                                imageUrl={item.imageUrl}
                                storagePath={item.imageStoragePath}
                                aspectHint={tr(
                                  locale,
                                  'نسبت پیشنهادی: ۴:۵ عمودی (مثلاً ۸۰۰×۱۰۰۰)',
                                  'Recommended ratio: 4:5 portrait (e.g. 800×1000)',
                                  'النسبة المقترحة: 4:5 عمودية'
                                )}
                                aspectClassName="aspect-[4/5]"
                                onChange={({ imageUrl, imageStoragePath }) =>
                                  patchBranch({ imageUrl, imageStoragePath })
                                }
                              />

                              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <LocalizedFieldInputs
                                  label={tr(locale, 'متن دکمه / لینک (CTA)', 'CTA Label', 'نص الزر')}
                                  value={item.ctaLabel}
                                  activeLocale={editLocale}
                                  showAllLangs={false}
                                  maxLength={80}
                                  onChange={(ctaLabel) => patchBranch({ ctaLabel })}
                                />
                                <label className="space-y-1.5 text-[12px]">
                                  <span className="font-medium text-[#3F3C36]">
                                    {tr(
                                      locale,
                                      'لینک مقصد / فیلتر فروشگاه (اختیاری)',
                                      'Destination URL / Filter (optional)',
                                      'الرابط أو التصفية (اختياري)'
                                    )}
                                  </span>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    value={item.targetUrl}
                                    onChange={(e) => patchBranch({ targetUrl: e.target.value })}
                                    placeholder="/shop?category=classical (blank = drawer)"
                                    className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 font-mono text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                                  />
                                </label>
                              </div>

                              {/* Optional Drawer Specification Items */}
                              <div className="space-y-2 border-t border-[#E5E1D8] pt-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-[12px] font-medium text-[#3F3C36]">
                                    {tr(
                                      locale,
                                      'موارد داخل کشوی جزئیات (در صورت خالی بودن لینک)',
                                      'Drawer spec bullets (when link is empty)',
                                      'نقاط التفاصيل داخل الدرج'
                                    )}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={item.plannedFields.length >= MAX_BRANCH_PLANNED_FIELDS}
                                    onClick={() =>
                                      patchBranch({
                                        plannedFields: [...item.plannedFields, emptyLocalized()],
                                      })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 border border-[#D6D1C6] px-2.5 py-1 text-[11px] text-[#141413] hover:border-[#141413] disabled:opacity-40"
                                  >
                                    <Plus className="h-3 w-3" />
                                    {tr(locale, 'افزودن مورد', 'Add spec', 'إضافة')}
                                  </button>
                                </div>
                                {item.plannedFields.map((field, fIdx) => (
                                  <div key={fIdx} className="flex items-end gap-2">
                                    <div className="flex-1">
                                      <LocalizedFieldInputs
                                        label={`#${formatNumber(fIdx + 1, locale)}`}
                                        value={field}
                                        activeLocale={editLocale}
                                        showAllLangs={false}
                                        maxLength={200}
                                        onChange={(nextField) =>
                                          patchBranch({
                                            plannedFields: item.plannedFields.map((x, i) =>
                                              i === fIdx ? nextField : x
                                            ),
                                          })
                                        }
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        patchBranch({
                                          plannedFields: item.plannedFields.filter(
                                            (_, i) => i !== fIdx
                                          ),
                                        })
                                      }
                                      className="inline-flex h-[40px] w-10 shrink-0 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* =================================================================
                SECTION 4: PERMANENCE & SELECTION CRITERIA
               ================================================================= */}
            {section === 'criteria' && (
              <div className="space-y-6 border border-[#D6D1C6] bg-[#FAF9F6] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E1D8] pb-4">
                  <div>
                    <h4 className="text-[16px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        'آنچه یک فرش اصیل را ماندگار می‌کند',
                        'Permanence & Selection Criteria',
                        'ما الذي يمنح السجادة الأصيلة خلودها'
                      )}
                    </h4>
                    <p className="mt-1 text-[12px] text-[#6B655B]">
                      {tr(
                        locale,
                        'ویرایش کامل تیتر، پاراگراف معرفی و کارت‌های معیار با تصویر، آیکون مونوکروم، حالت بصری و ترتیب نمایش.',
                        'Edit heading, intro paragraph, and feature cards with image, monochrome icon, visual variant, ordering, and visibility.',
                        'تحرير العنوان والمقدمة والبطاقات مع الصورة والأيقونة والترتيب وإمكانية الإخفاء.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        criteria: { ...p.criteria, enabled: !p.criteria.enabled },
                      }))
                    }
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-2 border px-3.5 text-[12px] font-medium ${
                      draft.criteria.enabled
                        ? 'border-[#547A5D]/50 bg-[#EFF5F0] text-[#2F5237]'
                        : 'border-[#D6D1C6] bg-[#FFFFFF] text-[#58554F]'
                    }`}
                  >
                    {draft.criteria.enabled ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {draft.criteria.enabled
                        ? tr(locale, 'نمایش بخش: فعال', 'Visible', 'ظاهر')
                        : tr(locale, 'مخفی', 'Hidden', 'مخفي')}
                    </span>
                  </button>
                </div>

                <LocalizedFieldInputs
                  label={tr(locale, 'عنوان کوچک بالا (Kicker)', 'Kicker', 'العنوان العلوي')}
                  value={draft.criteria.kicker}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={140}
                  onChange={(kicker) =>
                    updateDraft((p) => ({ ...p, criteria: { ...p.criteria, kicker } }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'تیتر اصلی بخش', 'Section Heading', 'عنوان القسم')}
                  value={draft.criteria.heading}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  maxLength={220}
                  onChange={(heading) =>
                    updateDraft((p) => ({ ...p, criteria: { ...p.criteria, heading } }))
                  }
                />

                <LocalizedFieldInputs
                  label={tr(locale, 'پاراگراف معرفی', 'Intro Paragraph', 'الفقرة التمهيدية')}
                  value={draft.criteria.intro}
                  activeLocale={editLocale}
                  showAllLangs={showAllLangs}
                  multiline
                  rows={2}
                  maxLength={800}
                  onChange={(intro) =>
                    updateDraft((p) => ({ ...p, criteria: { ...p.criteria, intro } }))
                  }
                />

                {/* Criteria Cards Repeater */}
                <div className="space-y-3 border-t border-[#E5E1D8] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-[13px] font-semibold text-[#141413]">
                      {tr(
                        locale,
                        `کارت‌های معیار (${formatNumber(draft.criteria.items.length, locale)} / ${formatNumber(MAX_CRITERIA_ITEMS, locale)})`,
                        `Criteria Cards (${draft.criteria.items.length} / ${MAX_CRITERIA_ITEMS})`,
                        `بطاقات المعايير (${formatNumber(draft.criteria.items.length, locale)} / ${formatNumber(MAX_CRITERIA_ITEMS, locale)})`
                      )}
                    </h5>
                    <button
                      type="button"
                      disabled={draft.criteria.items.length >= MAX_CRITERIA_ITEMS}
                      onClick={() => {
                        const newCard: HomepageCriteriaCard = {
                          id: makeId('criteria'),
                          title: { fa: 'معیار جدید', en: 'New criterion', ar: 'معيار جديد' },
                          summary: emptyLocalized(),
                          body: emptyLocalized(),
                          details: [],
                          imageUrl: '',
                          imageStoragePath: '',
                          imageAlt: emptyLocalized(),
                          icon: 'shield',
                          tone: 'obsidian',
                          variant: 'default',
                          sortOrder: draft.criteria.items.length,
                          enabled: true,
                        };
                        updateDraft((p) => ({
                          ...p,
                          criteria: {
                            ...p.criteria,
                            items: [...p.criteria.items, newCard],
                          },
                        }));
                        setOpenCriteriaId(newCard.id);
                      }}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 border border-[#141413] bg-[#141413] px-3.5 text-[12px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{tr(locale, 'افزودن کارت', 'Add card', 'إضافة بطاقة')}</span>
                    </button>
                  </div>

                  {draft.criteria.items.length === 0 ? (
                    <div className="border border-dashed border-[#C7C1B5] bg-[#FFFFFF] p-6 text-center text-[13px] text-[#6B655B]">
                      {tr(locale, 'هنوز کارتی ثبت نشده است.', 'No criteria cards added yet.', 'لا توجد بطاقات بعد.')}
                    </div>
                  ) : (
                    draft.criteria.items.map((card, idx) => {
                      const isOpen = openCriteriaId === card.id;
                      const displayTitle =
                        card.title[locale] || card.title.fa || card.title.en || card.id;
                      const patchCard = (patch: Partial<HomepageCriteriaCard>) =>
                        updateDraft((p) => ({
                          ...p,
                          criteria: {
                            ...p.criteria,
                            items: p.criteria.items.map((c) =>
                              c.id === card.id ? { ...c, ...patch } : c
                            ),
                          },
                        }));

                      return (
                        <div key={card.id} className="border border-[#D6D1C6] bg-[#FFFFFF]">
                          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setOpenCriteriaId(isOpen ? null : card.id)}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-start"
                            >
                              {isOpen ? (
                                <ChevronUp className="h-4 w-4 shrink-0 text-[#6B655B]" />
                              ) : (
                                <ChevronDown className="h-4 w-4 shrink-0 text-[#6B655B]" />
                              )}
                              <CriteriaIcon icon={card.icon} className="h-4 w-4 shrink-0 text-[#7B6343]" />
                              <span className="truncate text-[13px] font-medium text-[#141413]">
                                {displayTitle}
                              </span>
                              {!card.enabled && (
                                <span className="border border-[#D6D1C6] bg-[#F3F1EC] px-2 py-0.5 text-[10px] text-[#6B655B]">
                                  {tr(locale, 'مخفی', 'Hidden', 'مخفي')}
                                </span>
                              )}
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => patchCard({ enabled: !card.enabled })}
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413]"
                              >
                                {card.enabled ? (
                                  <Eye className="h-3.5 w-3.5 text-[#2F5237]" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5 text-[#7A7368]" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    criteria: {
                                      ...p.criteria,
                                      items: moveItem(p.criteria.items, idx, idx - 1),
                                    },
                                  }))
                                }
                                aria-label="Move up"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === draft.criteria.items.length - 1}
                                onClick={() =>
                                  updateDraft((p) => ({
                                    ...p,
                                    criteria: {
                                      ...p.criteria,
                                      items: moveItem(p.criteria.items, idx, idx + 1),
                                    },
                                  }))
                                }
                                aria-label="Move down"
                                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D6D1C6] text-[#141413] disabled:opacity-35"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              {confirmDeleteKey === `criteria:${card.id}` ? (
                                <span className="flex items-center gap-1.5 border border-[#D8B9B6] bg-[#FAF4F3] px-2 py-1 text-[11px] text-[#7A3530]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDraft((p) => ({
                                        ...p,
                                        criteria: {
                                          ...p.criteria,
                                          items: p.criteria.items.filter((c) => c.id !== card.id),
                                        },
                                      }));
                                      setConfirmDeleteKey(null);
                                      if (openCriteriaId === card.id) setOpenCriteriaId(null);
                                    }}
                                    className="cursor-pointer font-semibold underline"
                                  >
                                    {tr(locale, 'تأیید حذف', 'Delete', 'تأكيد')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="cursor-pointer text-[#58554F]"
                                  >
                                    {tr(locale, 'انصراف', 'Cancel', 'إلغاء')}
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`criteria:${card.id}`)}
                                  aria-label="Delete card"
                                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530] hover:bg-[#FAF4F3]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isOpen && (
                            <div className="space-y-4 border-t border-[#E5E1D8] bg-[#FAF9F6] p-4 sm:p-5">
                              <LocalizedFieldInputs
                                label={tr(locale, 'عنوان کارت', 'Card Title', 'عنوان البطاقة')}
                                value={card.title}
                                activeLocale={editLocale}
                                showAllLangs={showAllLangs}
                                maxLength={160}
                                onChange={(title) => patchCard({ title })}
                              />

                              <LocalizedFieldInputs
                                label={tr(locale, 'خلاصه (Summary)', 'Summary Text', 'الملخص')}
                                value={card.summary}
                                activeLocale={editLocale}
                                showAllLangs={showAllLangs}
                                multiline
                                rows={2}
                                maxLength={800}
                                onChange={(summary) => patchCard({ summary })}
                              />

                              <LocalizedFieldInputs
                                label={tr(locale, 'متن تکمیلی (Detail / Body)', 'Detail / Body Text', 'التفاصيل')}
                                value={card.body}
                                activeLocale={editLocale}
                                showAllLangs={showAllLangs}
                                multiline
                                rows={3}
                                maxLength={1500}
                                onChange={(body) => patchCard({ body })}
                              />

                              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <label className="space-y-1.5 text-[12px]">
                                  <span className="font-medium text-[#3F3C36]">
                                    {tr(locale, 'آیکون مونوکروم', 'Monochrome Icon', 'الأيقونة')}
                                  </span>
                                  <select
                                    value={card.icon}
                                    onChange={(e) =>
                                      patchCard({ icon: e.target.value as HomepageCriteriaIcon })
                                    }
                                    className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                                  >
                                    {CRITERIA_ICON_OPTIONS.map((opt) => (
                                      <option key={opt.key} value={opt.key}>
                                        {tr(locale, opt.labelFa, opt.labelEn, opt.labelAr)}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="space-y-1.5 text-[12px]">
                                  <span className="font-medium text-[#3F3C36]">
                                    {tr(locale, 'حالت بصری کارت', 'Visual Variant', 'نمط البطاقة')}
                                  </span>
                                  <select
                                    value={card.variant}
                                    onChange={(e) =>
                                      patchCard({
                                        variant: e.target.value as HomepageCriteriaVariant,
                                      })
                                    }
                                    className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                                  >
                                    {VARIANT_OPTIONS.map((v) => (
                                      <option key={v.key} value={v.key}>
                                        {tr(locale, v.labelFa, v.labelEn, v.labelAr)}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <label className="space-y-1.5 text-[12px]">
                                  <span className="font-medium text-[#3F3C36]">
                                    {tr(locale, 'رنگ قاب', 'Frame Tone', 'لون الإطار')}
                                  </span>
                                  <select
                                    value={card.tone}
                                    onChange={(e) =>
                                      patchCard({ tone: e.target.value as HomepageFrameTone })
                                    }
                                    className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[12px] text-[#141413] focus:border-[#9C815D] focus:outline-none"
                                  >
                                    {TONE_OPTIONS.map((t) => (
                                      <option key={t.key} value={t.key}>
                                        {tr(locale, t.labelFa, t.labelEn, t.labelAr)}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              </div>

                              <HomepageImageUploader
                                section="criteria"
                                imageUrl={card.imageUrl}
                                storagePath={card.imageStoragePath}
                                aspectHint={tr(
                                  locale,
                                  'نسبت پیشنهادی: ۴:۵ عمودی یا ۴:۳',
                                  'Recommended ratio: 4:5 portrait or 4:3',
                                  'النسبة المقترحة: 4:5 أو 4:3'
                                )}
                                aspectClassName="aspect-[4/5]"
                                onChange={({ imageUrl, imageStoragePath }) =>
                                  patchCard({ imageUrl, imageStoragePath })
                                }
                              />

                              <div className="space-y-2 border-t border-[#E5E1D8] pt-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-[12px] font-medium text-[#3F3C36]">
                                    {tr(locale, 'نکات کلیدی (اختیاری)', 'Key Bullet Points', 'النقاط الرئيسية')}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={card.details.length >= MAX_CRITERIA_DETAILS}
                                    onClick={() =>
                                      patchCard({ details: [...card.details, emptyLocalized()] })
                                    }
                                    className="inline-flex cursor-pointer items-center gap-1 border border-[#D6D1C6] px-2.5 py-1 text-[11px] text-[#141413] hover:border-[#141413] disabled:opacity-40"
                                  >
                                    <Plus className="h-3 w-3" />
                                    {tr(locale, 'افزودن نکته', 'Add point', 'إضافة')}
                                  </button>
                                </div>
                                {card.details.map((det, dIdx) => (
                                  <div key={dIdx} className="flex items-end gap-2">
                                    <div className="flex-1">
                                      <LocalizedFieldInputs
                                        label={`#${formatNumber(dIdx + 1, locale)}`}
                                        value={det}
                                        activeLocale={editLocale}
                                        showAllLangs={false}
                                        maxLength={260}
                                        onChange={(nextDet) =>
                                          patchCard({
                                            details: card.details.map((x, i) =>
                                              i === dIdx ? nextDet : x
                                            ),
                                          })
                                        }
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        patchCard({
                                          details: card.details.filter((_, i) => i !== dIdx),
                                        })
                                      }
                                      className="inline-flex h-[40px] w-10 shrink-0 cursor-pointer items-center justify-center border border-[#D8B9B6] text-[#7A3530]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </fieldset>
        </>
      )}
    </div>
  );
}
