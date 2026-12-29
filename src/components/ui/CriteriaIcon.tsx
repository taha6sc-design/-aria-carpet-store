import {
  Award,
  Compass,
  Gem,
  Globe,
  Layers,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { HomepageCriteriaIcon } from '../../types/commerce';

export const CRITERIA_ICON_OPTIONS: {
  key: HomepageCriteriaIcon;
  labelFa: string;
  labelEn: string;
  labelAr: string;
}[] = [
  { key: 'shield', labelFa: 'اصالت / سپر', labelEn: 'Shield', labelAr: 'درع' },
  { key: 'layers', labelFa: 'لایه‌ها / فضا', labelEn: 'Layers', labelAr: 'طبقات' },
  { key: 'package', labelFa: 'بسته‌بندی / ارسال', labelEn: 'Package', labelAr: 'تغليف' },
  { key: 'compass', labelFa: 'هدایت / مشاوره', labelEn: 'Compass', labelAr: 'بوصلة' },
  { key: 'sparkles', labelFa: 'ظرافت / هنر', labelEn: 'Sparkles', labelAr: 'تفاصيل' },
  { key: 'award', labelFa: 'نشان / گواهی', labelEn: 'Award', labelAr: 'شهادة' },
  { key: 'gem', labelFa: 'نفیس / کلکسیونی', labelEn: 'Gem', labelAr: 'جوهرة' },
  { key: 'globe', labelFa: 'بین‌المللی', labelEn: 'Globe', labelAr: 'عالمي' },
];

export function CriteriaIcon({
  icon,
  className = 'h-4 w-4',
}: {
  icon: HomepageCriteriaIcon;
  className?: string;
}) {
  switch (icon) {
    case 'layers':
      return <Layers className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'award':
      return <Award className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'gem':
      return <Gem className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'package':
      return <Package className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'shield':
    default:
      return <ShieldCheck className={className} strokeWidth={1.6} aria-hidden="true" />;
  }
}
