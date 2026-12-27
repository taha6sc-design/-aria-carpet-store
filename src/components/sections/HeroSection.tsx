import { useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowDownRight, Pause, Play } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import { Button } from '../ui/Button';
import { Container } from '../ui/Container';

import heroRevealPoster from '../../assets/images/video_carpet_reveal_1798350570481.jpg';

const HERO_VIDEO_PATH = '/assets/videos/aria-hero-carpet.mp4';

export function HeroSection() {
  const { locale, dir, t } = useLocale();
  const ArrowIcon = dir === 'rtl' ? ArrowDownLeft : ArrowDownRight;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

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
        // Autoplay may be blocked by strict browser policies; poster remains visible.
        setIsPaused(true);
      });
    }
  }, []);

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

  const toggleLabel = isPaused
    ? locale === 'fa'
      ? 'پخش ویدیو'
      : locale === 'ar'
        ? 'تشغيل الفيديو'
        : 'Play video'
    : locale === 'fa'
      ? 'توقف ویدیو'
      : locale === 'ar'
        ? 'إيقاف الفيديو'
        : 'Pause video';

  const heroCaption =
    locale === 'fa'
      ? 'نمایش ۷ ثانیه‌ای شکوه فرش ایرانی'
      : locale === 'ar'
        ? 'عرض سينمائي للسجادة الفارسية · ٧ ثوانٍ'
        : '7-second Persian carpet showcase';

  return (
    <section
      id="top"
      className="relative flex min-h-[calc(100svh-76px)] flex-col justify-between overflow-hidden bg-[#080808] text-[#F5F3EE]"
    >
      {/* Full-screen looping background showcase video */}
      <video
        ref={videoRef}
        src={HERO_VIDEO_PATH}
        poster={heroRevealPoster}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Layered luxury editorial scrims for crisp contrast across all frames */}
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
            <p className="mb-4 text-[13px] font-medium tracking-[0.04em] text-[#D3B587]">
              {t.hero.kicker}
            </p>

            <h1 className="font-display text-[clamp(2.35rem,5vw,4.5rem)] leading-[1.14] font-normal text-[#FCFBF7] drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)]">
              {t.hero.headline}
            </h1>

            <p className="mt-5 max-w-[48ch] text-[15px] leading-[1.85] text-[#ECE8E0] drop-shadow-[0_1px_12px_rgba(0,0,0,0.4)] sm:mt-6 sm:text-[16px]">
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

          {/* Minimal caption & playback toggle */}
          <div className="flex items-center justify-between gap-4 border-t border-white/20 pt-4 lg:flex-col lg:items-end lg:justify-end lg:border-t-0 lg:pt-0">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-px w-6 shrink-0 bg-[#C4A578]"
              />
              <span className="text-[12px] leading-[1.5] text-[#F2EEE7]">
                {heroCaption}
              </span>
            </div>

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
          </div>
        </div>
      </Container>

      {/* Full-Width 4-Column House Standards Strip */}
      <div className="relative z-10 border-t border-white/15 bg-[#080808]/55 backdrop-blur-[3px]">
        <Container className="py-2 sm:py-0 lg:py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {t.hero.standards.map((item, idx) => (
              <div
                key={item.title}
                className={`py-4 sm:py-6 lg:py-2 ${
                  idx > 0
                    ? 'border-t border-white/10 lg:border-t-0 lg:border-s lg:border-white/15 lg:ps-8'
                    : ''
                } ${idx < 3 ? 'lg:pe-8' : ''} ${
                  idx === 1 ? 'sm:border-t-0 sm:border-s sm:border-white/15 sm:ps-8' : ''
                } ${
                  idx === 3 ? 'sm:border-s sm:border-white/15 sm:ps-8' : ''
                } ${
                  idx === 0 || idx === 2 ? 'sm:pe-8' : ''
                }`}
              >
                <h2 className="text-[14px] font-medium text-[#F5F3EE]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-[13px] leading-[1.7] text-[#D2CCC2]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </div>
    </section>
  );
}
