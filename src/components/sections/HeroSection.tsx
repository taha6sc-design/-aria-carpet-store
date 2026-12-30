import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowDownLeft, ArrowDownRight, Pause, Play, RefreshCw } from 'lucide-react';
import heroPosterImg from '../../assets/images/hero_persian_carpet_interior_1798335746576.jpg';
import { DEFAULT_HOMEPAGE_SEED } from '../../data/homepageSeed';
import { useStore } from '../../context/StoreContext';
import { useLocale } from '../../i18n/LocaleContext';
import { isHeroBannerVisible, resolveCmsText } from '../../utils/homepageVisibility';
import { navigateTo } from '../../utils/router';
import { tr } from '../../utils/localization';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';

function handleCmsLinkClick(url: string) {
  const trimmed = url.trim();
  if (!trimmed) return;
  if (trimmed.startsWith('#')) {
    const el = document.querySelector(trimmed);
    el?.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  if (trimmed.startsWith('/shop')) {
    const qIndex = trimmed.indexOf('?');
    if (qIndex >= 0) {
      const params = new URLSearchParams(trimmed.slice(qIndex + 1));
      navigateTo({ page: 'shop', category: params.get('category') ?? undefined });
    } else {
      navigateTo({ page: 'shop' });
    }
    return;
  }
  if (trimmed === '/quote') {
    navigateTo({ page: 'quote' });
    return;
  }
  if (trimmed === '/about') {
    navigateTo({ page: 'about' });
    return;
  }
  if (/^https:\/\//i.test(trimmed)) {
    window.location.assign(trimmed);
  }
}

export function HeroSection() {
  const { locale, dir } = useLocale();
  const {
    homepageContent,
    homepageContentExists,
    homepageContentLoading,
    homepageContentError,
    refreshHomepageContent,
  } = useStore();
  const ArrowIcon = dir === 'rtl' ? ArrowDownLeft : ArrowDownRight;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  // Use the bundled editorial hero ONLY when no CMS document exists yet in Firestore.
  // Any saved/published admin configuration (including status: 'inactive') always takes precedence.
  const hero =
    homepageContent?.hero ??
    (!homepageContentLoading && !homepageContentError && !homepageContentExists
      ? { ...DEFAULT_HOMEPAGE_SEED.hero, imageUrl: heroPosterImg }
      : null);
  const videoUrl = hero?.videoUrl?.trim() ?? '';
  const imageUrl = hero?.imageUrl?.trim() ?? '';

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      video.pause();
      setIsPaused(true);
      return;
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setIsPaused(true);
      });
    }
  }, [videoUrl]);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video
        .play()
        .then(() => setIsPaused(false))
        .catch(() => setIsPaused(true));
    } else {
      video.pause();
      setIsPaused(true);
    }
  };

  if (homepageContentLoading && !hero) {
    return (
      <section
        id="top"
        className="flex min-h-[540px] items-end bg-[#080808] py-16 text-[#F5F3EE]"
      >
        <Container>
          <div className="max-w-2xl space-y-4">
            <div className="h-4 w-40 animate-pulse bg-white/10" />
            <div className="h-14 w-full animate-pulse bg-white/10" />
            <div className="h-5 w-4/5 animate-pulse bg-white/10" />
          </div>
        </Container>
      </section>
    );
  }

  if (homepageContentError && !hero) {
    return (
      <section
        id="top"
        className="flex min-h-[420px] items-center justify-center bg-[#080808] py-16 text-[#F5F3EE]"
      >
        <Container className="text-center">
          <AlertCircle className="mx-auto h-7 w-7 text-[#D3B587]" strokeWidth={1.6} aria-hidden="true" />
          <p className="mt-3 text-[15px] text-[#ECE8E0]">
            {tr(
              locale,
              'بارگذاری محتوای بنر اصلی با خطا مواجه شد.',
              'Unable to load homepage banner content right now.',
              'تعذر تحميل محتوى البانر الرئيسي حالياً.'
            )}
          </p>
          <button
            type="button"
            onClick={() => void refreshHomepageContent()}
            className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-white/30 px-5 text-[13px] font-medium text-[#F5F3EE] transition-colors hover:border-[#C4A578] hover:text-[#D3B587]"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            <span>{tr(locale, 'تلاش مجدد', 'Try again', 'إعادة المحاولة')}</span>
          </button>
        </Container>
      </section>
    );
  }

  if (!hero) {
    return (
      <section
        id="top"
        className="flex min-h-[360px] items-center justify-center bg-[#080808] py-16 text-[#D2CCC2]"
      >
        <Container className="text-center">
          <p className="text-[14px]">
            {tr(
              locale,
              'محتوای بنر اصلی هنوز در پنل مدیریت تنظیم نشده است.',
              'Homepage hero banner has not been configured in the Admin Panel yet.',
              'لم يتم إعداد البانر الرئيسي في لوحة الإدارة بعد.'
            )}
          </p>
        </Container>
      </section>
    );
  }

  if (!isHeroBannerVisible(hero)) {
    return null;
  }

  const kicker = resolveCmsText(hero.kicker, locale);
  const heading = resolveCmsText(hero.heading, locale);
  const body = resolveCmsText(hero.body, locale);
  const caption = resolveCmsText(hero.caption, locale);
  const imageAlt = resolveCmsText(hero.imageAlt, locale);
  const ctaLabel = resolveCmsText(hero.ctaLabel, locale);
  const secondaryCtaLabel = resolveCmsText(hero.secondaryCtaLabel, locale);

  const toggleLabel = isPaused
    ? tr(locale, 'پخش ویدیو', 'Play video', 'تشغيل الفيديو')
    : tr(locale, 'توقف ویدیو', 'Pause video', 'إيقاف الفيديو');

  return (
    <section
      id="top"
      className="relative flex min-h-[calc(100svh-76px)] flex-col justify-between overflow-hidden bg-[#080808] text-[#F5F3EE]"
    >
      {/* Dynamic Background Media (Video over Image, or Image only) */}
      {imageUrl && !videoUrl && (
        <img
          src={imageUrl}
          alt={imageAlt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          poster={imageUrl || undefined}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Subtle architectural dark gradient scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080808]/68 via-[#080808]/32 to-[#080808]/95"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          dir === 'rtl'
            ? 'bg-gradient-to-l from-[#080808]/80 via-[#080808]/38 to-transparent'
            : 'bg-gradient-to-r from-[#080808]/80 via-[#080808]/38 to-transparent'
        }`}
      />

      {/* Main Hero Editorial Copy */}
      <Container className="relative z-10 flex flex-1 flex-col justify-end pt-16 pb-10 sm:pt-24 sm:pb-12 lg:pt-28 lg:pb-14">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            {kicker && (
              <p className="mb-4 text-[13px] font-medium tracking-[0.04em] text-[#D3B587]">
                {kicker}
              </p>
            )}

            {heading && (
              <h1 className="font-display text-[clamp(2.35rem,5vw,4.5rem)] leading-[1.14] font-normal text-[#FCFBF7] drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)]">
                {heading}
              </h1>
            )}

            {body && (
              <p className="mt-5 max-w-[48ch] text-[15px] leading-[1.85] text-[#ECE8E0] drop-shadow-[0_1px_12px_rgba(0,0,0,0.4)] sm:mt-6 sm:text-[16px]">
                {body}
              </p>
            )}

            {(ctaLabel || secondaryCtaLabel) && (
              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4 sm:mt-10 sm:gap-x-8">
                {ctaLabel && (
                  <Button
                    href={hero.ctaUrl.startsWith('#') ? hero.ctaUrl : undefined}
                    onClick={
                      hero.ctaUrl && !hero.ctaUrl.startsWith('#')
                        ? () => handleCmsLinkClick(hero.ctaUrl)
                        : undefined
                    }
                    variant="primary-light"
                    className="min-h-[48px] w-full px-7 sm:w-auto"
                  >
                    <span>{ctaLabel}</span>
                    <ArrowIcon className="h-4 w-4" strokeWidth={1.6} />
                  </Button>
                )}
                {secondaryCtaLabel && (
                  <Button
                    href={hero.secondaryCtaUrl.startsWith('#') ? hero.secondaryCtaUrl : undefined}
                    onClick={
                      hero.secondaryCtaUrl && !hero.secondaryCtaUrl.startsWith('#')
                        ? () => handleCmsLinkClick(hero.secondaryCtaUrl)
                        : undefined
                    }
                    variant="underline-light"
                    className="min-h-[44px]"
                  >
                    {secondaryCtaLabel}
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Caption & optional playback toggle */}
          {(caption || videoUrl) && (
            <div className="flex items-center justify-between gap-4 border-t border-white/20 pt-4 lg:flex-col lg:items-end lg:justify-end lg:border-t-0 lg:pt-0">
              {caption && (
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="h-px w-6 shrink-0 bg-[#C4A578]" />
                  <span className="text-[12px] leading-[1.5] text-[#F2EEE7]">{caption}</span>
                </div>
              )}

              {videoUrl && (
                <button
                  type="button"
                  onClick={togglePlayback}
                  aria-label={toggleLabel}
                  title={toggleLabel}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-[#080808]/45 text-[#F5F3EE] backdrop-blur-sm transition-colors hover:border-[#C4A578] hover:bg-[#080808]/75 focus-visible:outline-2 focus-visible:outline-[#C4A578]"
                >
                  {isPaused ? (
                    <Play className="h-4 w-4 translate-x-[1px]" strokeWidth={1.7} />
                  ) : (
                    <Pause className="h-4 w-4" strokeWidth={1.7} />
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </Container>

      {/* Dynamic Standards Strip */}
      {hero.standards.length > 0 && (
        <div className="relative z-10 border-t border-white/15 bg-[#080808]/55 backdrop-blur-[3px]">
          <Container className="py-2 sm:py-0 lg:py-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              {hero.standards.map((item, idx) => (
                <div
                  key={item.id}
                  className={`py-4 sm:py-6 lg:py-2 ${
                    idx > 0
                      ? 'border-t border-white/10 lg:border-t-0 lg:border-s lg:border-white/15 lg:ps-8'
                      : ''
                  } ${idx < hero.standards.length - 1 ? 'lg:pe-8' : ''} ${
                    idx % 2 === 1 ? 'sm:border-t-0 sm:border-s sm:border-white/15 sm:ps-8' : 'sm:pe-8'
                  }`}
                >
                  <h2 className="text-[14px] font-medium text-[#F5F3EE]">
                    {resolveCmsText(item.title, locale)}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-[1.7] text-[#D2CCC2]">
                    {resolveCmsText(item.description, locale)}
                  </p>
                </div>
              ))}
            </div>
          </Container>
        </div>
      )}
    </section>
  );
}
