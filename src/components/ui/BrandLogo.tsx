import { useState } from 'react';
import { BRAND_LOGO_PATH } from '../../data/phase1';
import { useLocale } from '../../i18n/LocaleContext';

interface BrandLogoProps {
  variant?: 'full' | 'emblem';
  className?: string;
  sizeClassName?: string;
  alt?: string;
}

export function BrandLogo({
  variant = 'full',
  className = '',
  sizeClassName,
  alt,
}: BrandLogoProps) {
  const { t } = useLocale();
  const [imageFailed, setImageFailed] = useState(false);

  if (variant === 'emblem') {
    const dimensions = sizeClassName ?? 'h-9 w-9';
    const emblemAlt = alt !== undefined ? alt : t.meta.logoAlt;
    const isDecorative = emblemAlt === '';

    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-transparent ${dimensions} ${className}`}
        aria-hidden={isDecorative || undefined}
      >
        {!imageFailed ? (
          <img
            src={BRAND_LOGO_PATH}
            alt={emblemAlt}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            /*
             * Pixel-measured crop from the 600x600 source asset:
             * - Emblem bounds: X=149..449 (301px), Y=76..385 (310px), center=(299, 230.5).
             * - "ARIA" wordmark begins at Y=419 (34px pure-black gap below emblem).
             * Window X=129..469, Y=60..400 (340x340px square):
             * - Scale = 600/340 = 176.47%
             * - Offset left = -129/340 = -37.94%, top = -60/340 = -17.65%
             * Result: emblem sits at 4.7%..95.6% Y and 5.9%..94.1% X; wordmark starts at 105.6% Y.
             */
            className="absolute left-[-37.94%] top-[-17.65%] h-[176.47%] w-[176.47%] max-w-none mix-blend-screen"
          />
        ) : (
          <svg
            viewBox="0 0 64 64"
            className="h-full w-full p-1 text-[#F5F3EE]"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M14 44V30C14 20.06 22.06 12 32 12C41.94 12 50 20.06 50 30V44"
              stroke="currentColor"
              strokeWidth="6"
            />
            <path
              d="M24 50V32C24 27.58 27.58 24 32 24C36.42 24 40 27.58 40 32V50"
              stroke="currentColor"
              strokeWidth="5"
            />
            <path d="M24 39H40" stroke="currentColor" strokeWidth="4.5" />
          </svg>
        )}
      </span>
    );
  }

  const fullSize = sizeClassName ?? 'h-64 w-64 sm:h-80 sm:w-80';
  const fullAlt = alt !== undefined ? alt : t.meta.logoAlt;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-transparent ${fullSize} ${className}`}
    >
      {!imageFailed ? (
        <img
          src={BRAND_LOGO_PATH}
          alt={fullAlt}
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-contain mix-blend-screen"
        />
      ) : (
        <div className="flex flex-col items-center gap-4 text-[#F5F3EE]">
          <svg
            viewBox="0 0 120 100"
            className="h-28 w-28"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M22 72V44C22 23.01 39.01 6 60 6C80.99 6 98 23.01 98 44V72"
              stroke="currentColor"
              strokeWidth="12"
            />
            <path
              d="M42 86V48C42 38.06 50.06 30 60 30C69.94 30 78 38.06 78 48V86"
              stroke="currentColor"
              strokeWidth="10"
            />
            <path d="M42 64H78" stroke="currentColor" strokeWidth="9" />
          </svg>
          <span className="font-wordmark text-xl font-medium tracking-[0.28em]">
            ARIA CARPET
          </span>
        </div>
      )}
    </div>
  );
}
