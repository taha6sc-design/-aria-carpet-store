import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AlertCircle, ArrowUpLeft, ArrowUpRight, RefreshCw } from 'lucide-react';
import { DEFAULT_HOMEPAGE_SEED } from '../../data/homepageSeed';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import type { HomepageBranchItem } from '../../types/commerce';
import { getVisibleBranches, resolveCmsText } from '../../utils/homepageVisibility';
import { tr } from '../../utils/localization';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { EditorialImageFrame } from '../ui/EditorialImageFrame';
import { SectionHeading } from '../ui/SectionHeading';
import { CollectionDrawer } from './CollectionDrawer';

function openBranchDestination(url: string) {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/shop')) {
    const qIndex = trimmed.indexOf('?');
    if (qIndex >= 0) {
      const params = new URLSearchParams(trimmed.slice(qIndex + 1));
      navigateTo({ page: 'shop', category: params.get('category') ?? undefined });
    } else {
      navigateTo({ page: 'shop' });
    }
    return true;
  }
  if (trimmed.startsWith('#')) {
    document.querySelector(trimmed)?.scrollIntoView({ behavior: 'smooth' });
    return true;
  }
  if (trimmed === '/quote') {
    navigateTo({ page: 'quote' });
    return true;
  }
  if (trimmed === '/about') {
    navigateTo({ page: 'about' });
    return true;
  }
  if (/^https:\/\//i.test(trimmed)) {
    window.location.assign(trimmed);
    return true;
  }
  return false;
}

export function CollectionsSection() {
  const { locale, dir, formatNumber } = useLocale();
  const {
    homepageContent,
    homepageContentExists,
    homepageContentLoading,
    homepageContentError,
    refreshHomepageContent,
  } = useStore();
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [selectedBranch, setSelectedBranch] = useState<HomepageBranchItem | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Use baseline editorial collections ONLY when no CMS document exists yet in Firestore.
  const branches =
    homepageContent?.branches ??
    (!homepageContentLoading && !homepageContentError && !homepageContentExists
      ? DEFAULT_HOMEPAGE_SEED.branches
      : null);

  const enabledItems = useMemo(
    () => (branches ? getVisibleBranches(branches.items) : []),
    [branches]
  );

  // Build filter tabs dynamically from enabled branch categoryKey + localized tag
  const filters = useMemo(() => {
    const allLabel =
      resolveCmsText(branches?.allFilterLabel, locale) ||
      tr(locale, 'همه مجموعه‌ها', 'All collections', 'جميع المجموعات');
    const seen = new Map<string, string>();
    for (const item of enabledItems) {
      const key = item.categoryKey.trim() || 'general';
      if (!seen.has(key)) {
        seen.set(key, resolveCmsText(item.tag, locale) || key);
      }
    }
    return [
      { key: 'all', label: allLabel },
      ...Array.from(seen.entries()).map(([key, label]) => ({ key, label })),
    ];
  }, [branches?.allFilterLabel, enabledItems, locale]);

  const effectiveFilter = filters.some((f) => f.key === activeFilter) ? activeFilter : 'all';

  const visibleItems = useMemo(() => {
    if (effectiveFilter === 'all') return enabledItems;
    return enabledItems.filter((item) => (item.categoryKey.trim() || 'general') === effectiveFilter);
  }, [effectiveFilter, enabledItems]);

  if (branches && !branches.enabled) {
    return null;
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const total = filters.length;
    if (total === 0) return;

    const nextKey = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';

    let nextIndex: number | null = null;
    if (event.key === nextKey) nextIndex = (currentIndex + 1) % total;
    else if (event.key === prevKey) nextIndex = (currentIndex - 1 + total) % total;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = total - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetFilter = filters[nextIndex];
      setActiveFilter(targetFilter.key);
      tabRefs.current[targetFilter.key]?.focus();
    }
  };

  const handleBranchClick = (item: HomepageBranchItem) => {
    if (item.targetUrl && openBranchDestination(item.targetUrl)) {
      return;
    }
    setSelectedBranch(item);
  };

  const ArrowIcon = dir === 'rtl' ? ArrowUpLeft : ArrowUpRight;
  const kicker = resolveCmsText(branches?.kicker, locale);
  const title = resolveCmsText(branches?.title, locale);
  const subtitle = resolveCmsText(branches?.subtitle, locale);
  const emptyMessage =
    resolveCmsText(branches?.emptyMessage, locale) ||
    tr(
      locale,
      'هنوز شاخه‌ای در این بخش ثبت نشده است.',
      'No carpet branches are published yet.',
      'لم يتم نشر أي فئات بعد.'
    );

  return (
    <section
      id="collections"
      className="bg-[#F6F5F1] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          {(kicker || title || subtitle) && (
            <SectionHeading
              kicker={kicker}
              title={title}
              description={subtitle}
              tone="light"
            />
          )}

          {filters.length > 2 && (
            <div
              role="tablist"
              aria-label={title}
              className="grid w-full grid-cols-2 gap-1 border border-[#DCD7CD] bg-[#ECE9E2] p-1 sm:flex sm:w-auto sm:flex-wrap"
            >
              {filters.map((filter, idx) => {
                const isSelected = filter.key === effectiveFilter;
                return (
                  <button
                    key={filter.key}
                    ref={(el) => {
                      tabRefs.current[filter.key] = el;
                    }}
                    id={`collections-tab-${filter.key}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls="collections-tabpanel"
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveFilter(filter.key)}
                    onKeyDown={(event) => handleTabKeyDown(event, idx)}
                    className={`min-h-[44px] cursor-pointer whitespace-nowrap px-3.5 text-center text-[13px] font-medium transition-colors duration-200 sm:px-4 ${
                      isSelected
                        ? 'bg-[#141413] text-[#F6F5F1]'
                        : 'text-[#555047] hover:text-[#141413]'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          id="collections-tabpanel"
          role="tabpanel"
          aria-labelledby={`collections-tab-${effectiveFilter}`}
          tabIndex={0}
          className="mt-12 sm:mt-14 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9C815D]"
        >
          {homepageContentLoading && enabledItems.length === 0 ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="aspect-[4/5] animate-pulse border border-[#D9D5CC] bg-[#ECE9E2]"
                />
              ))}
            </div>
          ) : homepageContentError && enabledItems.length === 0 ? (
            <div
              role="alert"
              className="border border-[#D8B9B6] bg-[#FAF4F3] p-10 text-center text-[#7A3530]"
            >
              <AlertCircle className="mx-auto h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
              <p className="mt-3 text-[15px] font-medium">
                {tr(
                  locale,
                  'بارگذاری شاخه‌های فرش با خطا مواجه شد.',
                  'Failed to load carpet branches.',
                  'تعذر تحميل فئات السجاد.'
                )}
              </p>
              <button
                type="button"
                onClick={() => void refreshHomepageContent()}
                className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-[#7A3530] bg-[#FAF9F6] px-5 text-[13px] font-medium text-[#7A3530] hover:bg-[#7A3530] hover:text-[#FAF9F6]"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
                <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
              </button>
            </div>
          ) : visibleItems.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item) => {
                const fullIndex = enabledItems.findIndex((i) => i.id === item.id) + 1;
                const formattedIndex = `${fullIndex < 10 ? formatNumber(0) : ''}${formatNumber(fullIndex)}`;
                const itemTitle = resolveCmsText(item.title, locale);
                const itemTag = resolveCmsText(item.tag, locale);
                const itemDesc = resolveCmsText(item.description, locale);
                const itemCta = resolveCmsText(item.ctaLabel, locale);
                const itemAlt = resolveCmsText(item.imageAlt, locale);

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden border border-[#D9D5CC] bg-[#FFFFFF] transition-colors duration-200 hover:border-[#9C815D]"
                  >
                    <button
                      type="button"
                      onClick={() => handleBranchClick(item)}
                      aria-label={itemTitle}
                      className="block w-full cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C815D]"
                    >
                      <EditorialImageFrame
                        tone={item.tone}
                        imageSrc={item.imageUrl || undefined}
                        imageAlt={itemAlt}
                        aspectClassName="aspect-[4/5]"
                        className="w-full border-0 border-b border-[#EFECE6]"
                      />
                    </button>

                    <div className="flex flex-1 flex-col bg-[#FFFFFF] p-5 text-start">
                      <div className="flex items-center justify-between gap-3 text-[12px] font-normal text-[#555555]">
                        <span>{itemTag}</span>
                        <span className="tabular-nums shrink-0">{formattedIndex}</span>
                      </div>

                      <h3 className="mt-2 text-[18px] leading-[1.35] font-semibold text-[#111111] sm:text-[19px]">
                        <button
                          type="button"
                          onClick={() => handleBranchClick(item)}
                          className="cursor-pointer text-start transition-colors hover:text-[#7B6343]"
                        >
                          {itemTitle}
                        </button>
                      </h3>

                      {itemDesc && (
                        <p className="mt-2 flex-1 text-[14px] leading-[1.7] font-normal text-[#555555]">
                          {itemDesc}
                        </p>
                      )}

                      {itemCta && (
                        <div className="mt-5 border-t border-[#EFECE6] pt-3">
                          <button
                            type="button"
                            onClick={() => handleBranchClick(item)}
                            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[#111111] transition-colors hover:text-[#7B6343]"
                          >
                            <span>{itemCta}</span>
                            <ArrowIcon className="h-4 w-4" strokeWidth={1.6} />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="border border-[#D9D5CC] bg-[#FAF9F6] p-12 text-center text-[15px] text-[#58554F]">
              {emptyMessage}
            </div>
          )}
        </div>
      </Container>

      <CollectionDrawer
        item={selectedBranch}
        statusLabel={resolveCmsText(branches?.drawerStatusLabel, locale)}
        specsHeading={resolveCmsText(branches?.drawerSpecsHeading, locale)}
        note={resolveCmsText(branches?.drawerNote, locale)}
        onClose={() => setSelectedBranch(null)}
      />
    </section>
  );
}
