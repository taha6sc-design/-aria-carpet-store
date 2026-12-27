import { ArrowDownLeft, ArrowDownRight } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';
import { EditorialImageFrame } from '../ui/EditorialImageFrame';

import heroCarpetInterior from '../../assets/images/hero_persian_carpet_interior_1798335746576.jpg';

const HERO_IMAGE_PATH = heroCarpetInterior;

export function HeroSection() {
  const { locale, dir, t } = useLocale();
  const ArrowIcon = dir === 'rtl' ? ArrowDownLeft : ArrowDownRight;

  const heroImageAlt =
    locale === 'fa'
      ? 'تصویر نمایشی موقت از فرش دستباف ایرانی در فضای معماری معاصر'
      : locale === 'ar'
        ? 'صورة عرض مؤقتة لسجادة فارسية يدوية في مساحة معمارية معاصرة'
        : 'Temporary editorial preview of a Persian carpet in a contemporary architectural salon';

  const heroCaption =
    locale === 'fa'
      ? 'تصویر نمایشی موقت برای مرحله طراحی'
      : locale === 'ar'
        ? 'صورة مؤقتة لمرحلة التصميم'
        : 'Temporary visual preview for design stage';

  return (
    <section id="top" className="relative bg-[#080808] text-[#F5F3EE]">
      <Container className="pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-20 lg:pb-24">
        {/* Luxury Storefront Hero Split */}
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Editorial Copy Column */}
          <div className="flex flex-col justify-center lg:col-span-5">
            <p className="mb-4 text-[13px] font-medium tracking-[0.02em] text-[#9C815D]">
              {t.hero.kicker}
            </p>

            <h1 className="font-display max-w-xl text-[clamp(2.25rem,4.6vw,4.1rem)] leading-[1.16] font-normal text-[#F5F3EE]">
              {t.hero.headline}
            </h1>

            <p className="mt-5 max-w-[46ch] text-[15px] leading-[1.85] text-[#C8C3B9] sm:mt-6 sm:text-[16px]">
              {t.hero.subheadline}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 sm:mt-10 sm:gap-x-8">
              <Button
                href="#collections"
                variant="primary-light"
                className="min-h-[48px] w-full px-7 sm:w-auto"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowIcon className="h-4 w-4" strokeWidth={1.6} />
              </Button>
              <Button
                href="#craftsmanship"
                variant="underline-light"
                className="min-h-[44px]"
              >
                {t.hero.secondaryCta}
              </Button>
            </div>
          </div>

          {/* Dedicated Large Editorial Photography Stage */}
          <div className="flex lg:col-span-7">
            <EditorialImageFrame
              tone="obsidian"
              imageSrc={HERO_IMAGE_PATH}
              imageAlt={heroImageAlt}
              imagePriority
              aspectClassName="aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[540px]"
              className="w-full"
            >
              <div className="flex h-full flex-col justify-end p-5 sm:p-8 lg:p-10">
                <div className="flex items-end justify-between gap-4 border-t border-white/25 pt-4">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-px w-6 shrink-0 bg-[#C4A578]"
                    />
                    <span className="text-[12px] leading-[1.6] text-[#F5F2EB]">
                      {heroCaption}
                    </span>
                  </div>
                  <span className="font-wordmark hidden shrink-0 text-[11px] tracking-[0.26em] text-[#EAE6DE]/90 sm:inline">
                    ARIA CARPET
                  </span>
                </div>
              </div>
            </EditorialImageFrame>
          </div>
        </div>

        {/* Full-Width 4-Column House Standards Strip */}
        <div className="mt-12 grid grid-cols-1 border-t border-[#222224] pt-4 sm:mt-16 sm:grid-cols-2 sm:pt-0 lg:mt-20 lg:grid-cols-4 lg:pt-8">
          {t.hero.standards.map((item, idx) => (
            <div
              key={item.title}
              className={`py-5 sm:py-7 lg:py-2 ${
                idx > 0 ? 'border-t border-[#1D1D1F] lg:border-t-0 lg:border-s lg:border-[#222224] lg:ps-8' : ''
              } ${idx < 3 ? 'lg:pe-8' : ''} ${
                idx === 1 ? 'sm:border-t-0 sm:border-s sm:border-[#222224] sm:ps-8' : ''
              } ${
                idx === 3 ? 'sm:border-s sm:border-[#222224] sm:ps-8' : ''
              } ${
                idx === 0 || idx === 2 ? 'sm:pe-8' : ''
              }`}
            >
              <h2 className="text-[15px] font-medium text-[#F5F3EE]">
                {item.title}
              </h2>
              <p className="mt-2 text-[14px] leading-[1.75] text-[#B6B1A8]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
