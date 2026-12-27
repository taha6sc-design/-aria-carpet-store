interface SectionHeadingProps {
  kicker?: string;
  title: string;
  description?: string;
  tone?: 'dark' | 'light';
  className?: string;
}

export function SectionHeading({
  kicker,
  title,
  description,
  tone = 'light',
  className = '',
}: SectionHeadingProps) {
  const kickerColor = tone === 'dark' ? 'text-[#B6B1A8]' : 'text-[#666159]';
  const titleColor = tone === 'dark' ? 'text-[#F5F3EE]' : 'text-[#141413]';
  const descColor = tone === 'dark' ? 'text-[#B6B1A8]' : 'text-[#58554F]';

  return (
    <div className={`max-w-2xl ${className}`}>
      {kicker ? (
        <p className={`mb-3 text-[13px] font-medium tracking-[0.02em] ${kickerColor}`}>
          {kicker}
        </p>
      ) : null}
      <h2
        className={`font-display text-[clamp(1.85rem,3.2vw,2.85rem)] leading-[1.2] font-normal ${titleColor}`}
      >
        {title}
      </h2>
      {description ? (
        <p className={`mt-4 text-[15px] leading-[1.75] ${descColor}`}>{description}</p>
      ) : null}
    </div>
  );
}
