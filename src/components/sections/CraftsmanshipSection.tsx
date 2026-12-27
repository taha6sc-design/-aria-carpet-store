import { useState } from 'react';
import { useLocale } from '../../i18n/LocaleContext';
import { Container } from '../ui/Container';
import { EditorialImageFrame, type FrameTone } from '../ui/EditorialImageFrame';
import { SectionHeading } from '../ui/SectionHeading';

const CHAPTER_FRAME_TONES: Record<string, FrameTone> = {
  provenance: 'obsidian',
  spatial: 'sand',
  export: 'charcoal',
  concierge: 'umber',
};

export function CraftsmanshipSection() {
  const { locale, t } = useLocale();
  const [activeIndex, setActiveIndex] = useState(0);

  const activeChapter = t.craftsmanship.chapters[activeIndex] ?? t.craftsmanship.chapters[0];
  const frameTone = CHAPTER_FRAME_TONES[activeChapter.id] ?? 'obsidian';

  const frameLabel =
    locale === 'fa'
      ? 'فضای تصویر مستند بافت'
      : locale === 'ar'
        ? 'مساحة صورة تفاصيل النسيج'
        : 'Craftsmanship photography frame';

  return (
    <section
      id="craftsmanship"
      className="border-t border-[#E0DCD3] bg-[#ECE9E2] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        <SectionHeading
          kicker={t.craftsmanship.kicker}
          title={t.craftsmanship.title}
          description={t.craftsmanship.description}
          tone="light"
        />

        <div className="mt-12 grid grid-cols-1 items-stretch gap-8 sm:mt-14 lg:grid-cols-12 lg:gap-14">
          {/* Interactive Chapter Index */}
          <div className="flex flex-col border-t border-[#D3CEC3] lg:col-span-5">
            {t.craftsmanship.chapters.map((chapter, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-pressed={isActive}
                  className={`flex min-h-[72px] w-full cursor-pointer items-baseline gap-4 border-b border-[#D3CEC3] px-4 py-5 text-start transition-colors duration-200 sm:gap-5 sm:py-6 ${
                    isActive
                      ? 'bg-[#F6F5F1] text-[#141413]'
                      : 'bg-transparent text-[#58554F] hover:bg-[#F1EEE8] hover:text-[#141413]'
                  }`}
                >
                  <span
                    className={`tabular-nums text-[13px] font-medium ${
                      isActive ? 'text-[#7B6343]' : 'text-[#878177]'
                    }`}
                  >
                    {chapter.index}.
                  </span>
                  <span className="font-display text-[20px] leading-[1.35] font-normal sm:text-[22px]">
                    {chapter.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Synchronized Editorial Story & Studio Image Area */}
          <div className="flex lg:col-span-7">
            <div
              key={activeChapter.id}
              className="grid w-full grid-cols-1 gap-7 border border-[#D7D2C7] bg-[#F6F5F1] p-5 sm:gap-8 sm:p-8 md:grid-cols-12 md:items-center"
            >
              <div className="md:col-span-5">
                <EditorialImageFrame
                  tone={frameTone}
                  indexLabel={activeChapter.index}
                  label={frameLabel}
                  aspectClassName="aspect-[4/3] md:aspect-[4/5]"
                  className="w-full"
                />
              </div>

              <div className="md:col-span-7">
                <p className="tabular-nums text-[12px] font-medium text-[#7B6343]">
                  {activeChapter.index}
                </p>
                <h3 className="font-display mt-2 text-[25px] leading-[1.28] text-[#141413] sm:text-[27px]">
                  {activeChapter.title}
                </h3>
                <p className="mt-4 text-[15px] leading-[1.85] text-[#4F4B44]">
                  {activeChapter.summary}
                </p>
                <ul className="mt-6 space-y-3 border-t border-[#E2DED5] pt-5">
                  {activeChapter.details.map((detail) => (
                    <li
                      key={detail}
                      className="flex items-start gap-3 text-[14px] leading-[1.7] text-[#3F3C36]"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-px w-3 shrink-0 bg-[#9C815D]"
                      />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
