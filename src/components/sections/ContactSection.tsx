import { ArrowUpLeft, ArrowUpRight, MapPin, Phone, Send } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

const PHONE_DISPLAY = '09139089062';
const PHONE_HREF = 'tel:09139089062';
const TELEGRAM_ID_DISPLAY = '@Teckaria';
const TELEGRAM_ID_HREF = 'https://t.me/Teckaria';
const TELEGRAM_CHANNEL_DISPLAY = 't.me/ariiacarpet';
const TELEGRAM_CHANNEL_HREF = 'https://t.me/ariiacarpet';

export function ContactSection() {
  const { dir, t } = useLocale();
  const ArrowIcon = dir === 'rtl' ? ArrowUpLeft : ArrowUpRight;

  return (
    <section
      id="contact"
      className="border-t border-[#E0DCD3] bg-[#F6F5F1] py-16 text-[#141413] sm:py-20 lg:py-28"
    >
      <Container>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Heading Column */}
          <div className="lg:col-span-5">
            <SectionHeading
              kicker={t.contact.kicker}
              title={t.contact.title}
              description={t.contact.description}
              tone="light"
            />
          </div>

          {/* Hairline-Divided Contact Channels Grid */}
          <div className="lg:col-span-7">
            <div className="grid grid-cols-1 border-t border-[#D6D1C6] sm:grid-cols-2">
              {/* Phone Number */}
              <div className="flex flex-col justify-between border-b border-[#D6D1C6] py-7 sm:pe-8">
                <div>
                  <div className="flex items-center gap-2.5 text-[#6B655B]">
                    <Phone className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="text-[13px] font-medium">{t.contact.phoneLabel}</span>
                  </div>
                  <p className="mt-4">
                    <a
                      href={PHONE_HREF}
                      dir="ltr"
                      className="tabular-nums inline-block text-[20px] font-medium tracking-[0.02em] text-[#141413] transition-colors duration-200 hover:text-[#7B6343] sm:text-[22px]"
                    >
                      {PHONE_DISPLAY}
                    </a>
                  </p>
                </div>

                <div className="mt-5">
                  <a
                    href={PHONE_HREF}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-[#141413] transition-colors duration-200 hover:text-[#7B6343]"
                  >
                    <span>{t.contact.phoneActionLabel}</span>
                    <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Telegram ID */}
              <div className="flex flex-col justify-between border-b border-[#D6D1C6] py-7 sm:border-s sm:border-[#D6D1C6] sm:ps-8">
                <div>
                  <div className="flex items-center gap-2.5 text-[#6B655B]">
                    <Send className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="text-[13px] font-medium">{t.contact.telegramIdLabel}</span>
                  </div>
                  <p className="mt-4">
                    <a
                      href={TELEGRAM_ID_HREF}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="inline-block text-[20px] font-medium tracking-[0.01em] text-[#141413] transition-colors duration-200 hover:text-[#7B6343] sm:text-[22px]"
                    >
                      {TELEGRAM_ID_DISPLAY}
                    </a>
                  </p>
                </div>

                <div className="mt-5">
                  <a
                    href={TELEGRAM_ID_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-[#141413] transition-colors duration-200 hover:text-[#7B6343]"
                  >
                    <span>{t.contact.telegramIdActionLabel}</span>
                    <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Official Telegram Channel */}
              <div className="flex flex-col justify-between border-b border-[#D6D1C6] py-7 sm:col-span-2">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div>
                    <div className="flex items-center gap-2.5 text-[#6B655B]">
                      <Send className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="text-[13px] font-medium">{t.contact.channelLabel}</span>
                    </div>
                    <p className="mt-3 text-[14px] leading-[1.7] text-[#55514B]">
                      {t.contact.channelDescription}
                    </p>
                    <p className="mt-2">
                      <a
                        href={TELEGRAM_CHANNEL_HREF}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="inline-block text-[16px] font-medium text-[#141413] transition-colors duration-200 hover:text-[#7B6343] sm:text-[18px]"
                      >
                        {TELEGRAM_CHANNEL_DISPLAY}
                      </a>
                    </p>
                  </div>

                  <a
                    href={TELEGRAM_CHANNEL_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 border border-[#141413] bg-[#141413] px-6 text-[13px] font-medium whitespace-nowrap text-[#F6F5F1] transition-colors duration-200 hover:border-[#7B6343] hover:bg-[#7B6343]"
                  >
                    <span>{t.contact.channelActionLabel}</span>
                    <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Location / Address */}
              <div className="border-b border-[#D6D1C6] py-7 sm:col-span-2">
                <div className="flex items-center gap-2.5 text-[#6B655B]">
                  <MapPin className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-[13px] font-medium">{t.contact.addressLabel}</span>
                </div>
                <address className="mt-4 max-w-2xl text-[15px] leading-[1.9] not-italic text-[#141413] sm:text-[16px]">
                  {t.contact.addressValue}
                </address>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
