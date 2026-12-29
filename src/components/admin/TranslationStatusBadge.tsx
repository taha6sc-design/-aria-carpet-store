import { AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleContext';
import {
  ALL_LOCALES,
  formatIssueReason,
  LOCALE_SHORT_LABELS,
  TRANSLATION_STATUS_BADGE_CLASSES,
  TRANSLATION_STATUS_LABELS,
  type FieldTranslationState,
  type TranslationReport,
} from '../../utils/localization';

interface TranslationStatusBadgeProps {
  report: TranslationReport;
  showLocales?: boolean;
  compact?: boolean;
}

const LOCALE_CHIP_STYLE: Record<FieldTranslationState, string> = {
  ok: 'border-[#547A5D]/40 bg-[#EFF5F0] text-[#2F5237]',
  missing: 'border-[#8D4B46]/45 bg-[#F9EFEE] text-[#8D4B46]',
  needs_review: 'border-[#9C815D]/55 bg-[#F7F1E6] text-[#6B5335]',
};

export function TranslationStatusBadge({
  report,
  showLocales = true,
  compact = false,
}: TranslationStatusBadgeProps) {
  const { locale } = useLocale();
  const label = TRANSLATION_STATUS_LABELS[report.status][locale];
  const tooltip =
    report.issues.length > 0
      ? report.issues.map((issue) => formatIssueReason(issue, locale)).join('\n')
      : label;

  const Icon =
    report.status === 'complete'
      ? CheckCircle2
      : report.status === 'incomplete'
        ? AlertCircle
        : HelpCircle;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5" title={tooltip}>
      <span
        className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${TRANSLATION_STATUS_BADGE_CLASSES[report.status]}`}
      >
        <Icon className="h-3 w-3 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        <span>{label}</span>
      </span>

      {showLocales && !compact && (
        <span className="inline-flex items-center gap-1" dir="ltr">
          {ALL_LOCALES.map((loc) => (
            <span
              key={loc}
              className={`border px-1 py-0.5 text-[10px] font-medium leading-none ${LOCALE_CHIP_STYLE[report.localeStates[loc]]}`}
            >
              {LOCALE_SHORT_LABELS[loc]}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}
