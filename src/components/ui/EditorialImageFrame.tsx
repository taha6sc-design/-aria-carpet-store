import { useEffect, useState, type ReactNode } from 'react';
import { Image as ImageIcon } from 'lucide-react';

export type FrameTone =
  | 'obsidian'
  | 'charcoal'
  | 'travertine'
  | 'linen'
  | 'sand'
  | 'umber';

interface EditorialImageFrameProps {
  tone?: FrameTone;
  label?: string;
  indexLabel?: string;
  aspectClassName?: string;
  className?: string;
  children?: ReactNode;
  imageSrc?: string;
  imageAlt?: string;
  imagePriority?: boolean;
  showFrameIcon?: boolean;
}

const TONE_STYLES: Record<
  FrameTone,
  {
    surface: string;
    texture: string;
    text: string;
    muted: string;
    rule: string;
    weaveColor: string;
    vignette: string;
  }
> = {
  obsidian: {
    surface: 'bg-[#0C0C0B]',
    texture:
      'bg-[radial-gradient(ellipse_at_50%_38%,rgba(156,129,93,0.18),transparent_56%),radial-gradient(ellipse_at_80%_80%,rgba(245,243,238,0.05),transparent_55%)]',
    text: 'text-[#CFC9BF]',
    muted: 'text-[#8F897F]',
    rule: 'border-[#262420]',
    weaveColor: 'rgba(245,243,238,0.04)',
    vignette: 'from-black/65 via-transparent to-black/15',
  },
  charcoal: {
    surface: 'bg-[#171614]',
    texture:
      'bg-[radial-gradient(ellipse_at_35%_28%,rgba(182,163,134,0.17),transparent_56%),linear-gradient(160deg,rgba(255,255,255,0.04)_0%,transparent_48%,rgba(0,0,0,0.4)_100%)]',
    text: 'text-[#CFC9BF]',
    muted: 'text-[#969087]',
    rule: 'border-[#2F2D28]',
    weaveColor: 'rgba(245,243,238,0.035)',
    vignette: 'from-black/55 via-transparent to-transparent',
  },
  travertine: {
    surface: 'bg-[#E7E2D8]',
    texture:
      'bg-[radial-gradient(ellipse_at_30%_22%,rgba(255,255,255,0.65),transparent_58%),radial-gradient(ellipse_at_80%_82%,rgba(156,129,93,0.16),transparent_56%)]',
    text: 'text-[#4F4940]',
    muted: 'text-[#7A7368]',
    rule: 'border-[#D3CCC0]',
    weaveColor: 'rgba(20,20,19,0.035)',
    vignette: 'from-[#1D1B18]/10 via-transparent to-transparent',
  },
  linen: {
    surface: 'bg-[#ECE8DF]',
    texture:
      'bg-[radial-gradient(ellipse_at_72%_24%,rgba(255,255,255,0.68),transparent_60%),linear-gradient(160deg,rgba(156,129,93,0.09)_0%,transparent_55%,rgba(20,20,19,0.04)_100%)]',
    text: 'text-[#4F4940]',
    muted: 'text-[#7A7368]',
    rule: 'border-[#D7D1C5]',
    weaveColor: 'rgba(20,20,19,0.03)',
    vignette: 'from-[#1D1B18]/8 via-transparent to-transparent',
  },
  sand: {
    surface: 'bg-[#E0D8C9]',
    texture:
      'bg-[radial-gradient(ellipse_at_32%_28%,rgba(255,255,255,0.48),transparent_58%),radial-gradient(ellipse_at_78%_84%,rgba(123,99,67,0.18),transparent_60%)]',
    text: 'text-[#4A433A]',
    muted: 'text-[#736B5F]',
    rule: 'border-[#CBC1B1]',
    weaveColor: 'rgba(20,20,19,0.04)',
    vignette: 'from-[#1D1B18]/12 via-transparent to-transparent',
  },
  umber: {
    surface: 'bg-[#211E1A]',
    texture:
      'bg-[radial-gradient(ellipse_at_60%_24%,rgba(156,129,93,0.24),transparent_58%),linear-gradient(180deg,rgba(255,255,255,0.03)_0%,rgba(0,0,0,0.36)_100%)]',
    text: 'text-[#D3CBC0]',
    muted: 'text-[#9C9488]',
    rule: 'border-[#38332B]',
    weaveColor: 'rgba(245,243,238,0.035)',
    vignette: 'from-black/55 via-transparent to-transparent',
  },
};

export function EditorialImageFrame({
  tone = 'travertine',
  label,
  indexLabel,
  aspectClassName = 'aspect-[4/5]',
  className = '',
  children,
  imageSrc,
  imageAlt = '',
  imagePriority = false,
  showFrameIcon = true,
}: EditorialImageFrameProps) {
  const style = TONE_STYLES[tone];
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [imageSrc]);

  const showPhoto = Boolean(imageSrc) && !imageError;

  return (
    <div
      className={`relative overflow-hidden border ${style.rule} ${style.surface} ${aspectClassName} ${className}`}
    >
      {showPhoto ? (
        <>
          <img
            src={imageSrc}
            alt={imageAlt}
            loading={imagePriority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={imagePriority ? 'high' : 'auto'}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
          {/* Subtle measured contrast scrim only when overlay text/children sit on top */}
          {children || label || indexLabel ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/20"
            />
          ) : null}
        </>
      ) : (
        <>
          {/* Soft gallery lighting falloff */}
          <div
            aria-hidden="true"
            className={`absolute inset-0 ${style.texture}`}
          />

          {/* Ultra-fine woven surface texture using explicit subtle tint */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              backgroundImage: `repeating-linear-gradient(0deg, ${style.weaveColor} 0px, ${style.weaveColor} 1px, transparent 1px, transparent 7px), repeating-linear-gradient(90deg, ${style.weaveColor} 0px, ${style.weaveColor} 1px, transparent 1px, transparent 7px)`,
            }}
          />

          {/* Subtle bottom ambient scrim */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-t ${style.vignette}`}
          />
        </>
      )}

      {children ? (
        <div className="relative z-10 flex h-full w-full flex-col">{children}</div>
      ) : label || indexLabel ? (
        <div className="relative z-10 flex h-full w-full flex-col justify-between p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            {indexLabel ? (
              <span
                className={`tabular-nums text-[12px] font-medium ${
                  showPhoto ? 'text-[#F2EEE7]' : style.muted
                }`}
              >
                {indexLabel}
              </span>
            ) : (
              <span />
            )}
            {!showPhoto && showFrameIcon ? (
              <ImageIcon
                className={`h-4 w-4 opacity-50 transition-opacity duration-200 group-hover:opacity-80 ${style.muted}`}
                strokeWidth={1.4}
                aria-hidden="true"
              />
            ) : null}
          </div>

          {label ? (
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-px w-5 shrink-0 bg-[#C4A578]"
              />
              <span
                className={`text-[12px] leading-[1.5] ${
                  showPhoto ? 'text-[#F5F2EB]' : style.text
                }`}
              >
                {label}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
