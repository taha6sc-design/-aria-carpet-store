import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { DESIGN_COLOR_TOKENS, TYPOGRAPHY_NUMERAL_SAMPLES } from '../../data/phase1';
import { useLocale } from '../../i18n/LocaleContext';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

export function DesignSystemSection() {
  const { locale, dir, t, formatNumber } = useLocale();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyHex = async (id: string, hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      // Clipboard API may be unavailable in restricted frames.
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1600);
  };

  return (
    <section
      id="design-system"
      className="border-t border-[#E0DCD3] bg-[#FAF9F6] py-20 text-[#141413] lg:py-28"
    >
      <Container>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading
            kicker={t.designSystem.kicker}
            title={t.designSystem.title}
            description={t.designSystem.description}
            tone="light"
          />

          <p className="text-[13px] text-[#58554F]">
            {t.designSystem.directionLabel}:{' '}
            <span className="font-mono font-medium text-[#141413]">
              {locale.toUpperCase()} / {dir.toUpperCase()}
            </span>
          </p>
        </div>

        {/* Color Tokens Grid */}
        <div className="mt-14 border-t border-[#E2DED5] pt-10">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-[#141413]">
              {t.designSystem.paletteHeading}
            </h3>
            <p className="text-[12px] text-[#6B655B]">{t.designSystem.copyHint}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {DESIGN_COLOR_TOKENS.map((swatch) => {
              const displayName =
                locale === 'fa'
                  ? swatch.nameFa
                  : locale === 'ar'
                    ? swatch.nameAr
                    : swatch.name;
              const displayRole =
                locale === 'fa'
                  ? swatch.roleFa
                  : locale === 'ar'
                    ? swatch.roleAr
                    : swatch.role;
              const isCopied = copiedId === swatch.id;

              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => handleCopyHex(swatch.id, swatch.hex)}
                  className="group flex cursor-pointer flex-col text-start"
                >
                  <div
                    className={`relative flex aspect-[4/3] w-full items-end justify-between border border-[#D9D5CC] p-3 transition-transform duration-200 group-hover:-translate-y-0.5 ${
                      swatch.isDarkText ? 'text-[#141413]' : 'text-[#F5F3EE]'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    <span className="font-mono text-[12px] font-medium">
                      {swatch.hex}
                    </span>
                    <span className="opacity-75 transition-opacity group-hover:opacity-100">
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
                      )}
                    </span>
                  </div>

                  <p className="mt-3 text-[13px] font-medium text-[#141413]">
                    {isCopied ? t.designSystem.copiedLabel : displayName}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-[1.5] text-[#6B655B]">
                    {displayRole}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Typography & Principles Split */}
        <div className="mt-16 grid grid-cols-1 gap-12 border-t border-[#E2DED5] pt-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h3 className="mb-6 text-[15px] font-semibold text-[#141413]">
              {t.designSystem.typographyHeading}
            </h3>

            <div className="divide-y divide-[#E6E2DA] border-y border-[#E6E2DA]">
              <div className="py-6">
                <p className="mb-2 text-[12px] text-[#6B655B]">
                  {t.designSystem.displaySampleLabel}
                </p>
                <p className="font-display text-[clamp(1.65rem,2.6vw,2.35rem)] leading-[1.3] text-[#141413]">
                  {t.designSystem.displaySampleText}
                </p>
              </div>

              <div className="py-6">
                <p className="mb-2 text-[12px] text-[#6B655B]">
                  {t.designSystem.bodySampleLabel}
                </p>
                <p className="max-w-xl text-[15px] leading-[1.85] text-[#45423C]">
                  {t.designSystem.bodySampleText}
                </p>
              </div>

              <div className="py-6">
                <p className="mb-2 text-[12px] text-[#6B655B]">
                  {t.designSystem.numeralsSampleLabel}
                </p>
                <div className="tabular-nums flex flex-wrap gap-x-8 gap-y-2 text-[18px] text-[#141413]">
                  {TYPOGRAPHY_NUMERAL_SAMPLES.map((num) => (
                    <span key={num}>{formatNumber(num)}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <h3 className="mb-4 text-[15px] font-semibold text-[#141413]">
              {t.designSystem.motifsHeading}
            </h3>
            <p className="text-[14px] leading-[1.8] text-[#58554F]">
              {t.designSystem.motifsDescription}
            </p>

            <div className="mt-8 divide-y divide-[#E6E2DA] border-t border-[#E6E2DA]">
              {t.designSystem.layoutPrinciples.map((principle) => (
                <div key={principle.title} className="py-5">
                  <h4 className="text-[14px] font-medium text-[#141413]">
                    {principle.title}
                  </h4>
                  <p className="mt-1.5 text-[13px] leading-[1.75] text-[#58554F]">
                    {principle.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
