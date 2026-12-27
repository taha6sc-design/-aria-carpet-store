export interface DesignColorToken {
  id: string;
  name: string;
  nameFa: string;
  nameAr: string;
  role: string;
  roleFa: string;
  roleAr: string;
  hex: string;
  isDarkText: boolean;
}

/**
 * Public path to the official ARIA CARPET logo asset served from `/public`.
 */
export const BRAND_LOGO_PATH = '/assets/aistudio/aria-logo-full_35dcf72c.jpg';

/**
 * Reference color tokens powering the editorial luxury identity of ARIA CARPET.
 */
export const DESIGN_COLOR_TOKENS: DesignColorToken[] = [
  {
    id: 'obsidian',
    name: 'Obsidian',
    nameFa: 'ابسیدین',
    nameAr: 'أوبسيديان',
    role: 'Primary dark canvas & footer',
    roleFa: 'بوم تیره اصلی و فوتر',
    roleAr: 'الخلفية الداكنة الأساسية والتذييل',
    hex: '#090909',
    isDarkText: false,
  },
  {
    id: 'charcoal',
    name: 'Charcoal',
    nameFa: 'ذغالی عمیق',
    nameAr: 'فحمي عميق',
    role: 'Dark text & architectural surfaces',
    roleFa: 'متن تیره و سطوح معماری',
    roleAr: 'النص الداكن والأسطح المعمارية',
    hex: '#141413',
    isDarkText: false,
  },
  {
    id: 'antique-brass',
    name: 'Antique Brass',
    nameFa: 'برنج کهنه',
    nameAr: 'نحاس عتيق',
    role: 'Subtle metallic accent & rules',
    roleFa: 'تأکید ظریف فلزی و خطوط جداکننده',
    roleAr: 'تفاصيل معدنية هادئة وفواصل',
    hex: '#9E825E',
    isDarkText: false,
  },
  {
    id: 'travertine',
    name: 'Travertine',
    nameFa: 'تراورتن',
    nameAr: 'ترافرتين',
    role: 'Editorial borders & neutral frames',
    roleFa: 'حاشیه‌ها و قاب‌های خنثی',
    roleAr: 'الحدود والإطارات المحايدة',
    hex: '#D9D5CC',
    isDarkText: true,
  },
  {
    id: 'warm-linen',
    name: 'Warm Linen',
    nameFa: 'کتان گرم',
    nameAr: 'كتان دافئ',
    role: 'Soft secondary surface',
    roleFa: 'سطح ثانویه لطیف',
    roleAr: 'سطح ثانوي ناعم',
    hex: '#EFECE6',
    isDarkText: true,
  },
  {
    id: 'ivory-silk',
    name: 'Ivory Silk',
    nameFa: 'ابریشم عاجی',
    nameAr: 'حرير عاجي',
    role: 'Primary light canvas & typography on dark',
    roleFa: 'بوم روشن اصلی و تایپوگرافی روی تیره',
    roleAr: 'الخلفية الفاتحة الأساسية والنص على الداكن',
    hex: '#FAF9F6',
    isDarkText: true,
  },
];

/**
 * Sample numeral values demonstrating locale-aware formatting across FA, EN, and AR.
 */
export const TYPOGRAPHY_NUMERAL_SAMPLES: readonly number[] = [
  1404,
  1890,
  240,
  350,
  9000,
  1200000,
];
