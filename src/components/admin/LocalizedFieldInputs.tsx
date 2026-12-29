import type { Locale } from '../../i18n/types';
import type { LocalizedText } from '../../types/commerce';

interface LocalizedFieldInputsProps {
  label: string;
  value: LocalizedText;
  onChange: (next: LocalizedText) => void;
  activeLocale: Locale;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  disabled?: boolean;
  showAllLangs?: boolean;
}

const LANG_META: { key: Locale; label: string; dir: 'rtl' | 'ltr' }[] = [
  { key: 'fa', label: 'FA', dir: 'rtl' },
  { key: 'en', label: 'EN', dir: 'ltr' },
  { key: 'ar', label: 'AR', dir: 'rtl' },
];

export function LocalizedFieldInputs({
  label,
  value,
  onChange,
  activeLocale,
  multiline = false,
  rows = 2,
  maxLength = 400,
  placeholder = '',
  disabled = false,
  showAllLangs = false,
}: LocalizedFieldInputsProps) {
  const langs = showAllLangs ? LANG_META : LANG_META.filter((l) => l.key === activeLocale);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#3F3C36]">{label}</span>
        {!showAllLangs && (
          <span className="font-mono text-[10px] text-[#7A7368] uppercase">{activeLocale}</span>
        )}
      </div>

      <div className={showAllLangs ? 'grid grid-cols-1 gap-2.5 md:grid-cols-3' : ''}>
        {langs.map((lang) => {
          const val = value[lang.key] ?? '';
          return (
            <div key={lang.key} className="space-y-1">
              {showAllLangs && (
                <span className="block font-mono text-[10px] text-[#7A7368]">{lang.label}</span>
              )}
              {multiline ? (
                <textarea
                  dir={lang.dir}
                  rows={rows}
                  maxLength={maxLength}
                  disabled={disabled}
                  value={val}
                  placeholder={placeholder}
                  onChange={(e) => onChange({ ...value, [lang.key]: e.target.value })}
                  className="w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 py-2 text-[13px] leading-[1.7] text-[#141413] placeholder:text-[#9A9386] focus:border-[#9C815D] focus:outline-none disabled:bg-[#F3F1EC] disabled:opacity-70"
                />
              ) : (
                <input
                  type="text"
                  dir={lang.dir}
                  maxLength={maxLength}
                  disabled={disabled}
                  value={val}
                  placeholder={placeholder}
                  onChange={(e) => onChange({ ...value, [lang.key]: e.target.value })}
                  className="min-h-[40px] w-full border border-[#D6D1C6] bg-[#FFFFFF] px-3 text-[13px] text-[#141413] placeholder:text-[#9A9386] focus:border-[#9C815D] focus:outline-none disabled:bg-[#F3F1EC] disabled:opacity-70"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
