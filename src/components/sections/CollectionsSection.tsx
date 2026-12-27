import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import type { CollectionBlueprint, CollectionFilterKey, Locale } from '../../i18n/types';
import { useLocale } from '../../i18n/LocaleContext';
import { Container } from '../ui/Container';
import { EditorialImageFrame, type FrameTone } from '../ui/EditorialImageFrame';
import { SectionHeading } from '../ui/SectionHeading';
import { CollectionDrawer } from './CollectionDrawer';

const COLLECTION_FRAME_TONES: Record<string, FrameTone> = {
  'slot-classical-medallion': 'travertine',
  'slot-classical-border': 'sand',
  'slot-contemporary-grid': 'linen',
  'slot-contemporary-horizon': 'travertine',
  'slot-silk-vault': 'umber',
  'slot-silk-lattice': 'charcoal',
};

import imgKashanMedallion from '../../assets/images/collection_kashan_medallion_1798335746434.jpg';
import imgTabrizBorder from '../../assets/images/collection_tabriz_border_1798335747524.jpg';
import imgModernGeometric from '../../assets/images/collection_modern_geometric_1798335747275.jpg';
import imgQashqaiTribal from '../../assets/images/collection_qashqai_tribal_1798335747665.jpg';
import imgIsfahanSilk from '../../assets/images/collection_isfahan_silk_1798335748386.jpg';

const COLLECTION_IMAGES: Record<string, { src: string; alt: Record<Locale, string> }> = {
  'slot-classical-medallion': {
    src: imgKashanMedallion,
    alt: {
      fa: 'تصویر نمایشی موقت از فرش سنتی ترنج‌دار کاشان',
      en: 'Temporary preview of a traditional Kashan medallion Persian carpet',
      ar: 'صورة مؤقتة لسجادة كاشان فارسية تقليدية',
    },
  },
  'slot-classical-border': {
    src: imgTabrizBorder,
    alt: {
      fa: 'تصویر نمایشی موقت از حاشیه معماری فرش تبریز',
      en: 'Temporary preview of a layered border Tabriz Persian carpet',
      ar: 'صورة مؤقتة لحواف سجادة تبريز فارسية',
    },
  },
  'slot-contemporary-grid': {
    src: imgModernGeometric,
    alt: {
      fa: 'تصویر نمایشی موقت از فرش مدرن هندسی ایرانی',
      en: 'Temporary preview of a modern geometric Persian carpet',
      ar: 'صورة مؤقتة لسجادة فارسية هندسية معاصرة',
    },
  },
  'slot-contemporary-horizon': {
    src: imgQashqaiTribal,
    alt: {
      fa: 'تصویر نمایشی موقت از فرش عشایری قشقایی',
      en: 'Temporary preview of a Qashqai tribal Persian rug',
      ar: 'صورة مؤقتة لسجادة قشقاي قبلية فارسية',
    },
  },
  'slot-silk-vault': {
    src: imgIsfahanSilk,
    alt: {
      fa: 'تصویر نمایشی موقت از فرش ابریشمی اصفهان',
      en: 'Temporary preview of a fine silk Isfahan Persian carpet',
      ar: 'صورة مؤقتة لسجادة أصفهان حريرية فاخرة',
    },
  },
};

const COLLECTION_FRAME_LABELS: Record<string, Record<Locale, string>> = {
  'slot-classical-medallion': {
    fa: 'تصویر نمایشی موقت · سبک کاشان',
    en: 'Temporary preview · Kashan style',
    ar: 'صورة مؤقتة · طراز كاشان',
  },
  'slot-classical-border': {
    fa: 'تصویر نمایشی موقت · سبک تبریز',
    en: 'Temporary preview · Tabriz style',
    ar: 'صورة مؤقتة · طراز تبريز',
  },
  'slot-contemporary-grid': {
    fa: 'تصویر نمایشی موقت · طراحی معاصر',
    en: 'Temporary preview · Modern design',
    ar: 'صورة مؤقتة · تصميم معاصر',
  },
  'slot-contemporary-horizon': {
    fa: 'تصویر نمایشی موقت · بافت قشقایی',
    en: 'Temporary preview · Qashqai weave',
    ar: 'صورة مؤقتة · نسيج قشقاي',
  },
  'slot-silk-vault': {
    fa: 'تصویر نمایشی موقت · سبک اصفهان',
    en: 'Temporary preview · Isfahan silk style',
    ar: 'صورة مؤقتة · طراز أصفهان الحريري',
  },
  'slot-silk-lattice': {
    fa: 'قاب عکاسی کلوزآپ گره',
    en: 'Close-up weave frame',
    ar: 'إطار تفاصيل العقد',
  },
};

export function CollectionsSection() {
  const { locale, dir, t, formatNumber } = useLocale();
  const [activeFilter, setActiveFilter] = useState<CollectionFilterKey>('all');
  const [selectedSlot, setSelectedSlot] = useState<CollectionBlueprint | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const visibleItems = useMemo(() => {
    if (activeFilter === 'all') {
      return t.collections.items;
    }
    return t.collections.items.filter((item) => item.category === activeFilter);
  }, [activeFilter, t.collections.items]);

  const activeDrawerItem = useMemo(() => {
    if (!selectedSlot) {
      return null;
    }
    return t.collections.items.find((item) => item.id === selectedSlot.id) ?? null;
  }, [selectedSlot, t.collections.items]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const filters = t.collections.filters;
    const total = filters.length;
    if (total === 0) {
      return;
    }

    const nextKey = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const prevKey = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';

    let nextIndex: number | null = null;
    if (event.key === nextKey) {
      nextIndex = (currentIndex + 1) % total;
    } else if (event.key === prevKey) {
      nextIndex = (currentIndex - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetFilter = filters[nextIndex];
      setActiveFilter(targetFilter.key);
      tabRefs.current[targetFilter.key]?.focus();
    }
  };

  const ArrowIcon = dir === 'rtl' ? ArrowUpLeft : ArrowUpRight;
  const activeTabId = `collections-tab-${activeFilter}`;
  const tabPanelId = 'collections-tabpanel';
  const drawerImage = activeDrawerItem ? COLLECTION_IMAGES[activeDrawerItem.id] : undefined;

  return (
    <section
      id="collections"
      className="bg-[#F6F5F1] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading
            kicker={t.collections.kicker}
            title={t.collections.title}
            description={t.collections.description}
            tone="light"
          />

          {/* WAI-ARIA Tabs with Roving Tabindex & RTL/LTR Arrow Navigation */}
          <div
            role="tablist"
            aria-label={t.collections.title}
            className="grid w-full grid-cols-2 gap-1 border border-[#DCD7CD] bg-[#ECE9E2] p-1 sm:flex sm:w-auto sm:flex-wrap"
          >
            {t.collections.filters.map((filter, idx) => {
              const isSelected = filter.key === activeFilter;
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
                  aria-controls={tabPanelId}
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
        </div>

        {/* Linked WAI-ARIA Tabpanel */}
        <div
          id={tabPanelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          tabIndex={0}
          className="mt-12 sm:mt-14 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9C815D]"
        >
          {visibleItems.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item) => {
                const tone = COLLECTION_FRAME_TONES[item.id] ?? 'travertine';
                const image = COLLECTION_IMAGES[item.id];
                const fullIndex = t.collections.items.findIndex((i) => i.id === item.id) + 1;
                const formattedIndex = `${fullIndex < 10 ? formatNumber(0) : ''}${formatNumber(fullIndex)}`;
                const frameLabel = COLLECTION_FRAME_LABELS[item.id]?.[locale] ?? item.subtitle;

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col border-b border-[#DCD7CD] pb-6 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSlot(item)}
                      aria-label={item.title}
                      className="block w-full cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C815D]"
                    >
                      <EditorialImageFrame
                        tone={tone}
                        imageSrc={image?.src}
                        imageAlt={image?.alt[locale]}
                        indexLabel={formattedIndex}
                        label={frameLabel}
                        aspectClassName="aspect-[4/3] sm:aspect-[4/5]"
                        className="w-full transition-colors duration-200 group-hover:border-[#9C815D]"
                      />
                    </button>

                    <p className="mt-5 text-[12px] text-[#6B655B]">{item.subtitle}</p>

                    <h3 className="font-display mt-2 text-[23px] leading-[1.3] font-normal text-[#141413]">
                      <button
                        type="button"
                        onClick={() => setSelectedSlot(item)}
                        className="cursor-pointer text-start transition-colors hover:text-[#7B6343]"
                      >
                        {item.title}
                      </button>
                    </h3>

                    <p className="mt-2.5 flex-1 text-[14px] leading-[1.75] text-[#55514B]">
                      {item.description}
                    </p>

                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() => setSelectedSlot(item)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[#141413] transition-colors hover:text-[#7B6343]"
                      >
                        <span>{t.collections.slotActionLabel}</span>
                        <ArrowIcon className="h-4 w-4" strokeWidth={1.6} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="border border-[#D9D5CC] bg-[#FAF9F6] p-12 text-center text-[15px] text-[#58554F]">
              {t.collections.emptyState}
            </div>
          )}
        </div>
      </Container>

      <CollectionDrawer
        item={activeDrawerItem}
        tone={activeDrawerItem ? COLLECTION_FRAME_TONES[activeDrawerItem.id] ?? 'travertine' : 'travertine'}
        imageSrc={drawerImage?.src}
        imageAlt={drawerImage?.alt[locale]}
        onClose={() => setSelectedSlot(null)}
      />
    </section>
  );
}
