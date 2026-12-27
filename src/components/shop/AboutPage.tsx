import heroInterior from '../../assets/images/hero_persian_carpet_interior_1798335746576.jpg';
import { useLocale } from '../../i18n/LocaleContext';
import { SHOP_TRANSLATIONS } from '../../i18n/shopTranslations';
import { navigateTo } from '../../utils/router';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function AboutPage() {
  const { locale } = useLocale();
  const st = SHOP_TRANSLATIONS[locale];

  return (
    <section
      id="about-page"
      className="min-h-[calc(100vh-4rem)] border-t border-[#E0DCD3] bg-[#F6F5F1] py-12 text-[#141413] sm:py-16 lg:py-24"
    >
      <Container>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <SectionHeading
              kicker={st.about.kicker}
              title={st.about.title}
              description={st.about.lead}
              tone="light"
            />
            <div className="mt-6 space-y-5 text-[15px] leading-[1.9] text-[#4A463F]">
              {st.about.paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigateTo({ page: 'shop' })}
                className="min-h-[46px] cursor-pointer border border-[#141413] bg-[#141413] px-7 text-[13px] font-medium text-[#FAF9F6] hover:border-[#7B6343] hover:bg-[#7B6343]"
              >
                {st.about.ctaShop}
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ page: 'quote' })}
                className="min-h-[46px] cursor-pointer border border-[#9C815D] px-7 text-[13px] font-medium text-[#141413] hover:bg-[#9C815D] hover:text-[#080808]"
              >
                {st.about.ctaQuote}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] w-full overflow-hidden border border-[#D9D5CC] bg-[#ECE9E2]">
              <img
                src={heroInterior}
                alt={st.about.title}
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-8 border-t border-[#D6D1C6] pt-12 md:grid-cols-3">
          {st.about.pillars.map((pillar) => (
            <div key={pillar.title} className="space-y-2">
              <h2 className="font-display text-[22px] text-[#141413]">{pillar.title}</h2>
              <p className="text-[14px] leading-[1.85] text-[#58554F]">{pillar.detail}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
