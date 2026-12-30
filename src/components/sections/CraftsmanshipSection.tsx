import { useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { DEFAULT_HOMEPAGE_SEED } from '../../data/homepageSeed';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { getVisibleCriteria, resolveCmsText } from '../../utils/homepageVisibility';
import { tr } from '../../utils/localization';
import { Container } from '../ui/Container';
import { CriteriaIcon } from '../ui/CriteriaIcon';
import { EditorialImageFrame } from '../ui/EditorialImageFrame';
import { SectionHeading } from '../ui/SectionHeading';

export function CraftsmanshipSection() {
  const { locale, formatNumber } = useLocale();
  const {
    homepageContent,
    homepageContentExists,
    homepageContentLoading,
    homepageContentError,
    refreshHomepageContent,
  } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);

  // Use baseline editorial criteria ONLY when no CMS document exists yet in Firestore.
  const criteria =
    homepageContent?.criteria ??
    (!homepageContentLoading && !homepageContentError && !homepageContentExists
      ? DEFAULT_HOMEPAGE_SEED.criteria
      : null);
  const visibleItems = useMemo(
    () => (criteria ? getVisibleCriteria(criteria.items) : []),
    [criteria]
  );

  if (criteria && !criteria.enabled) {
    return null;
  }

  const safeIndex =
    activeIndex >= 0 && activeIndex < visibleItems.length ? activeIndex : 0;
  const activeCard = visibleItems[safeIndex] ?? null;

  const kicker = resolveCmsText(criteria?.kicker, locale);
  const heading = resolveCmsText(criteria?.heading, locale);
  const intro = resolveCmsText(criteria?.intro, locale);

  const cardSurfaceClass =
    activeCard?.variant === 'spotlight'
      ? 'border border-[#9C815D] bg-[#FFFFFF]'
      : activeCard?.variant === 'bordered'
        ? 'border-2 border-[#141413] bg-[#F6F5F1]'
        : 'border border-[#D7D2C7] bg-[#F6F5F1]';

  const formatIdx = (i: number) => `${i + 1 < 10 ? formatNumber(0) : ''}${formatNumber(i + 1)}`;

  return (
    <section
      id="craftsmanship"
      className="border-t border-[#E0DCD3] bg-[#ECE9E2] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        {(kicker || heading || intro) && (
          <SectionHeading
            kicker={kicker}
            title={heading}
            description={intro}
            tone="light"
          />
        )}

        {homepageContentLoading && visibleItems.length === 0 ? (
          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="h-72 animate-pulse border border-[#D3CEC3] bg-[#F6F5F1] lg:col-span-5" />
            <div className="h-72 animate-pulse border border-[#D3CEC3] bg-[#F6F5F1] lg:col-span-7" />
          </div>
        ) : homepageContentError && visibleItems.length === 0 ? (
          <div
            role="alert"
            className="mt-12 border border-[#D8B9B6] bg-[#FAF4F3] p-10 text-center text-[#7A3530]"
          >
            <AlertCircle className="mx-auto h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
            <p className="mt-3 text-[15px] font-medium">
              {tr(
                locale,
                'بارگذاری بخش معیارهای اصالت و ماندگاری با خطا مواجه شد.',
                'Failed to load selection criteria content.',
                'تعذر تحميل معايير الأصالة.'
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
        ) : visibleItems.length === 0 || !activeCard ? (
          <div className="mt-12 border border-[#D3CEC3] bg-[#F6F5F1] p-12 text-center text-[15px] text-[#58554F]">
            {tr(
              locale,
              'هنوز کارتی برای نمایش در این بخش ثبت نشده است.',
              'No selection criteria cards are published yet.',
              'لم يتم نشر أي بطاقات معايير بعد.'
            )}
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 items-stretch gap-8 sm:mt-14 lg:grid-cols-12 lg:gap-14">
            {/* Interactive Index List */}
            <div className="flex flex-col border-t border-[#D3CEC3] lg:col-span-5">
              {visibleItems.map((card, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-pressed={isActive}
                    className={`flex min-h-[72px] w-full cursor-pointer items-center gap-4 border-b border-[#D3CEC3] px-4 py-5 text-start transition-colors duration-200 sm:gap-5 sm:py-6 ${
                      isActive
                        ? 'bg-[#F6F5F1] text-[#141413]'
                        : 'bg-transparent text-[#58554F] hover:bg-[#F1EEE8] hover:text-[#141413]'
                    }`}
                  >
                    <CriteriaIcon
                      icon={card.icon}
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#7B6343]' : 'text-[#878177]'}`}
                    />
                    <span
                      className={`tabular-nums text-[13px] font-medium ${
                        isActive ? 'text-[#7B6343]' : 'text-[#878177]'
                      }`}
                    >
                      {formatIdx(idx)}.
                    </span>
                    <span className="font-display text-[20px] leading-[1.35] font-normal sm:text-[22px]">
                      {resolveCmsText(card.title, locale)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Criteria Detail Card */}
            <div className="flex lg:col-span-7">
              <div
                key={activeCard.id}
                className={`grid w-full grid-cols-1 gap-7 p-5 sm:gap-8 sm:p-8 md:grid-cols-12 md:items-center ${cardSurfaceClass}`}
              >
                <div className="md:col-span-5">
                  <EditorialImageFrame
                    tone={activeCard.tone}
                    imageSrc={activeCard.imageUrl || undefined}
                    imageAlt={resolveCmsText(activeCard.imageAlt, locale)}
                    indexLabel={formatIdx(safeIndex)}
                    aspectClassName="aspect-[4/3] md:aspect-[4/5]"
                    className="w-full"
                  />
                </div>

                <div className="md:col-span-7">
                  <div className="flex items-center gap-2 text-[#7B6343]">
                    <CriteriaIcon icon={activeCard.icon} className="h-4 w-4" />
                    <p className="tabular-nums text-[12px] font-medium">{formatIdx(safeIndex)}</p>
                  </div>
                  <h3 className="font-display mt-2 text-[25px] leading-[1.28] text-[#141413] sm:text-[27px]">
                    {resolveCmsText(activeCard.title, locale)}
                  </h3>
                  {resolveCmsText(activeCard.summary, locale) && (
                    <p className="mt-4 text-[15px] leading-[1.85] text-[#4F4B44]">
                      {resolveCmsText(activeCard.summary, locale)}
                    </p>
                  )}
                  {resolveCmsText(activeCard.body, locale) && (
                    <p className="mt-3 text-[14px] leading-[1.8] text-[#5E5A52]">
                      {resolveCmsText(activeCard.body, locale)}
                    </p>
                  )}
                  {activeCard.details.length > 0 && (
                    <ul className="mt-6 space-y-3 border-t border-[#E2DED5] pt-5">
                      {activeCard.details.map((detail, dIdx) => (
                        <li
                          key={dIdx}
                          className="flex items-start gap-3 text-[14px] leading-[1.7] text-[#3F3C36]"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-2.5 h-px w-3 shrink-0 bg-[#9C815D]"
                          />
                          <span>{resolveCmsText(detail, locale)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
