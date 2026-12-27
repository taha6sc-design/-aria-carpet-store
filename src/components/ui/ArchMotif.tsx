import type { ArchMotifVariant } from '../../i18n/types';

interface ArchMotifProps {
  variant: ArchMotifVariant;
  tone?: 'light' | 'dark';
  className?: string;
}

export function ArchMotif({
  variant,
  tone = 'light',
  className = '',
}: ArchMotifProps) {
  const primary = tone === 'dark' ? '#EAE6DE' : '#1A1A18';
  const secondary = tone === 'dark' ? '#3A3834' : '#CFCAC0';
  const accent = '#9C815D';

  return (
    <svg
      viewBox="0 0 400 300"
      className={`h-full w-full ${className}`}
      fill="none"
      aria-hidden="true"
    >
      {/* Subtle architectural weave frame */}
      <rect x="20" y="20" width="360" height="260" stroke={secondary} strokeWidth="1" />
      <rect x="30" y="30" width="340" height="240" stroke={secondary} strokeWidth="0.75" opacity="0.65" />

      {variant === 'vault' && (
        <g>
          <path
            d="M118 250V142C118 96.71 154.71 60 200 60C245.29 60 282 96.71 282 142V250"
            stroke={primary}
            strokeWidth="1.25"
          />
          <path
            d="M148 250V152C148 123.28 171.28 100 200 100C228.72 100 252 123.28 252 152V250"
            stroke={accent}
            strokeWidth="1.2"
          />
          <path
            d="M174 250V162C174 147.64 185.64 136 200 136C214.36 136 226 147.64 226 162V250"
            stroke={primary}
            strokeWidth="0.9"
            opacity="0.75"
          />
          <line x1="80" y1="250" x2="320" y2="250" stroke={secondary} strokeWidth="1" />
          <line x1="174" y1="196" x2="226" y2="196" stroke={accent} strokeWidth="1" />
          <circle cx="200" cy="60" r="3" fill={accent} />
        </g>
      )}

      {variant === 'medallion' && (
        <g>
          <line x1="200" y1="30" x2="200" y2="270" stroke={secondary} strokeWidth="0.75" />
          <line x1="30" y1="150" x2="370" y2="150" stroke={secondary} strokeWidth="0.75" />
          <path
            d="M200 68L268 150L200 232L132 150L200 68Z"
            stroke={primary}
            strokeWidth="1.2"
          />
          <path
            d="M200 94L246 150L200 206L154 150L200 94Z"
            stroke={accent}
            strokeWidth="1.2"
          />
          <circle cx="200" cy="150" r="24" stroke={primary} strokeWidth="0.9" />
          <circle cx="200" cy="150" r="6" fill={accent} />
          <path d="M30 82H76L30 128" stroke={secondary} strokeWidth="1" />
          <path d="M370 82H324L370 128" stroke={secondary} strokeWidth="1" />
          <path d="M30 218H76L30 172" stroke={secondary} strokeWidth="1" />
          <path d="M370 218H324L370 172" stroke={secondary} strokeWidth="1" />
        </g>
      )}

      {variant === 'border' && (
        <g>
          <rect x="64" y="54" width="272" height="192" stroke={primary} strokeWidth="1.2" />
          <rect x="82" y="72" width="236" height="156" stroke={accent} strokeWidth="1" />
          <rect x="108" y="98" width="184" height="104" stroke={primary} strokeWidth="0.85" opacity="0.7" />
          <line x1="64" y1="54" x2="108" y2="98" stroke={secondary} strokeWidth="0.8" />
          <line x1="336" y1="54" x2="292" y2="98" stroke={secondary} strokeWidth="0.8" />
          <line x1="64" y1="246" x2="108" y2="202" stroke={secondary} strokeWidth="0.8" />
          <line x1="336" y1="246" x2="292" y2="202" stroke={secondary} strokeWidth="0.8" />
          <path
            d="M170 202V150C170 133.43 183.43 120 200 120C216.57 120 230 133.43 230 150V202"
            stroke={accent}
            strokeWidth="1.15"
          />
        </g>
      )}

      {variant === 'grid' && (
        <g>
          <line x1="112" y1="30" x2="112" y2="270" stroke={secondary} strokeWidth="0.8" />
          <line x1="200" y1="30" x2="200" y2="270" stroke={secondary} strokeWidth="0.8" />
          <line x1="288" y1="30" x2="288" y2="270" stroke={secondary} strokeWidth="0.8" />
          <line x1="30" y1="110" x2="370" y2="110" stroke={secondary} strokeWidth="0.8" />
          <line x1="30" y1="190" x2="370" y2="190" stroke={secondary} strokeWidth="0.8" />
          <rect x="112" y="110" width="88" height="80" stroke={primary} strokeWidth="1.35" />
          <rect x="200" y="110" width="88" height="80" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1.1" />
          <path d="M112 190L200 110" stroke={primary} strokeWidth="0.9" opacity="0.6" />
          <path d="M200 190L288 110" stroke={accent} strokeWidth="0.9" />
          <circle cx="200" cy="110" r="3" fill={primary} />
        </g>
      )}

      {variant === 'horizon' && (
        <g>
          {[78, 102, 126, 150, 174, 198, 222].map((y, idx) => (
            <line
              key={y}
              x1="64"
              y1={y}
              x2="336"
              y2={y}
              stroke={idx === 3 ? accent : idx % 2 === 0 ? primary : secondary}
              strokeWidth={idx === 3 ? 1.5 : 0.85}
              opacity={idx === 3 ? 1 : 0.65}
            />
          ))}
          <path
            d="M150 222V172C150 144.39 172.39 122 200 122C227.61 122 250 144.39 250 172V222"
            stroke={primary}
            strokeWidth="1.15"
            fill={tone === 'dark' ? '#111111' : '#F6F5F1'}
            fillOpacity="0.65"
          />
          <line x1="200" y1="78" x2="200" y2="222" stroke={accent} strokeWidth="0.9" opacity="0.8" />
        </g>
      )}

      {variant === 'lattice' && (
        <g>
          <path d="M90 150L145 78L200 150L145 222L90 150Z" stroke={primary} strokeWidth="1" />
          <path d="M200 150L255 78L310 150L255 222L200 150Z" stroke={primary} strokeWidth="1" />
          <path d="M145 150L200 78L255 150L200 222L145 150Z" stroke={accent} strokeWidth="1.25" />
          <circle cx="145" cy="150" r="14" stroke={secondary} strokeWidth="0.9" />
          <circle cx="255" cy="150" r="14" stroke={secondary} strokeWidth="0.9" />
          <circle cx="200" cy="150" r="22" stroke={primary} strokeWidth="0.9" />
          <circle cx="200" cy="150" r="3.5" fill={accent} />
        </g>
      )}
    </svg>
  );
}
