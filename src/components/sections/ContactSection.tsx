import { ArrowUpLeft, ArrowUpRight, Clock, Instagram, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { getLocalizedText } from '../../utils/format';
import { tr } from '../../utils/localization';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

const DEFAULT_PHONE = '09139089062';
const DEFAULT_TELEGRAM_ID = '@Teckaria';
const TELEGRAM_CHANNEL_DISPLAY = 't.me/ariiacarpet';
const TELEGRAM_CHANNEL_HREF = 'https://t.me/ariiacarpet';

function buildTelegramHref(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return cleaned;
  return `https://t.me/${cleaned.replace(/^@/, '')}`;
}

function buildWhatsappHref(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return cleaned;
  const digits = cleaned.replace(/[^\d]/g, '');
  return digits ? `https://wa.me/${digits}` : '';
}

function buildInstagramHref(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return cleaned;
  return `https://instagram.com/${cleaned.replace(/^@/, '')}`;
}

export function ContactSection() {
  const { locale, dir, t } = useLocale();
  const { storeContact } = useStore();
  const ArrowIcon = dir === 'rtl' ? ArrowUpLeft : ArrowUpRight;

  // Prefer live Firestore values edited in Admin Panel; keep real house channels as fallback if blank
  const phoneDisplay = storeContact.phone.trim() || DEFAULT_PHONE;
  const phoneHref = `tel:${phoneDisplay.replace(/\s+/g, '')}`;

  const telegramDisplay = storeContact.telegram.trim() || DEFAULT_TELEGRAM_ID;
  const telegramHref = buildTelegramHref(telegramDisplay);

  const whatsappDisplay = storeContact.whatsapp.trim();
  const whatsappHref = buildWhatsappHref(whatsappDisplay);

  const emailDisplay = storeContact.email.trim();
  const instagramDisplay = storeContact.instagram.trim();
  const instagramHref = buildInstagramHref(instagramDisplay);

  const workingHours = getLocalizedText(storeContact.workingHours, locale);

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
                      href={phoneHref}
                      dir="ltr"
                      className="tabular-nums inline-block text-[20px] font-medium tracking-[0.02em] text-[#141413] transition-colors duration-200 hover:text-[#7B6343] sm:text-[22px]"
                    >
                      {phoneDisplay}
                    </a>
                  </p>
                </div>

                <div className="mt-5">
                  <a
                    href={phoneHref}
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
                      href={telegramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="inline-block text-[20px] font-medium tracking-[0.01em] text-[#141413] transition-colors duration-200 hover:text-[#7B6343] sm:text-[22px]"
                    >
                      {telegramDisplay}
                    </a>
                  </p>
                </div>

                <div className="mt-5">
                  <a
                    href={telegramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-[#141413] transition-colors duration-200 hover:text-[#7B6343]"
                  >
                    <span>{t.contact.telegramIdActionLabel}</span>
                    <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Optional WhatsApp (shown when configured in Admin Panel) */}
              {whatsappDisplay && (
                <div className="flex flex-col justify-between border-b border-[#D6D1C6] py-7 sm:pe-8">
                  <div>
                    <div className="flex items-center gap-2.5 text-[#6B655B]">
                      <MessageCircle className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="text-[13px] font-medium">
                        {tr(locale, 'واتساپ', 'WhatsApp', 'واتساب')}
                      </span>
                    </div>
                    <p className="mt-4">
                      {whatsappHref ? (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="ltr"
                          className="tabular-nums inline-block text-[18px] font-medium text-[#141413] transition-colors hover:text-[#7B6343]"
                        >
                          {whatsappDisplay}
                        </a>
                      ) : (
                        <span dir="ltr" className="tabular-nums inline-block text-[18px] font-medium text-[#141413]">
                          {whatsappDisplay}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* Optional Email (shown when configured in Admin Panel) */}
              {emailDisplay && (
                <div
                  className={`flex flex-col justify-between border-b border-[#D6D1C6] py-7 ${
                    whatsappDisplay ? 'sm:border-s sm:border-[#D6D1C6] sm:ps-8' : 'sm:pe-8'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2.5 text-[#6B655B]">
                      <Mail className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                      <span className="text-[13px] font-medium">
                        {tr(locale, 'ایمیل پشتیبانی', 'Support Email', 'البريد الإلكتروني')}
                      </span>
                    </div>
                    <p className="mt-4">
                      <a
                        href={`mailto:${emailDisplay}`}
                        dir="ltr"
                        className="inline-block break-all text-[17px] font-medium text-[#141413] transition-colors hover:text-[#7B6343]"
                      >
                        {emailDisplay}
                      </a>
                    </p>
                  </div>
                </div>
              )}

              {/* Optional Instagram (shown when configured in Admin Panel) */}
              {instagramDisplay && (
                <div className="flex flex-col justify-between border-b border-[#D6D1C6] py-7 sm:col-span-2">
                  <div className="flex items-center gap-2.5 text-[#6B655B]">
                    <Instagram className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="text-[13px] font-medium">
                      {tr(locale, 'اینستاگرام', 'Instagram', 'إنستغرام')}
                    </span>
                  </div>
                  <p className="mt-3">
                    {instagramHref ? (
                      <a
                        href={instagramHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 text-[16px] font-medium text-[#141413] transition-colors hover:text-[#7B6343]"
                      >
                        <span>{instagramDisplay}</span>
                        <ArrowIcon className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                      </a>
                    ) : (
                      <span dir="ltr" className="text-[16px] font-medium text-[#141413]">
                        {instagramDisplay}
                      </span>
                    )}
                  </p>
                </div>
              )}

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

              {/* Optional Localized Working Hours */}
              {workingHours && (
                <div className="border-b border-[#D6D1C6] py-7 sm:col-span-2">
                  <div className="flex items-center gap-2.5 text-[#6B655B]">
                    <Clock className="h-4 w-4 shrink-0 text-[#9C815D]" strokeWidth={1.6} aria-hidden="true" />
                    <span className="text-[13px] font-medium">
                      {tr(locale, 'ساعات پاسخ‌گویی', 'Working Hours', 'ساعات العمل')}
                    </span>
                  </div>
                  <p className="mt-3 text-[15px] leading-[1.8] text-[#141413]">
                    {workingHours}
                  </p>
                </div>
              )}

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
