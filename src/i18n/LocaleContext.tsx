import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LOCALE, TRANSLATIONS, getLocaleMeta, type LocaleMeta } from './index';
import type { Direction, Locale, TranslationDictionary } from './types';

interface LocaleContextValue {
  locale: Locale;
  dir: Direction;
  meta: LocaleMeta;
  t: TranslationDictionary;
  setLocale: (next: Locale) => void;
  formatNumber: (value: number) => string;
}

const STORAGE_KEY = 'aria-carpet-locale';

const OG_LOCALE_MAP: Record<Locale, string> = {
  fa: 'fa_IR',
  en: 'en_US',
  ar: 'ar_AE',
};

function upsertMeta(attrName: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') {
    return DEFAULT_LOCALE;
  }
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'fa' || saved === 'en' || saved === 'ar') {
    return saved;
  }
  return DEFAULT_LOCALE;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  const meta = useMemo(() => getLocaleMeta(locale), [locale]);
  const t = TRANSLATIONS[locale];

  useEffect(() => {
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
    document.title = t.meta.title;

    // Sync description, OpenGraph, and Twitter card meta for client-side navigation.
    // Note: Static social crawlers require per-locale SSR/pre-rendered HTML (documented in ARCHITECTURE.md).
    upsertMeta('name', 'description', t.meta.description);
    upsertMeta('property', 'og:title', t.meta.title);
    upsertMeta('property', 'og:description', t.meta.description);
    upsertMeta('property', 'og:locale', OG_LOCALE_MAP[locale]);
    upsertMeta('name', 'twitter:title', t.meta.title);
    upsertMeta('name', 'twitter:description', t.meta.description);

    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }
  }, [locale, meta.code, meta.dir, t.meta.description, t.meta.title]);

  const formatter = useMemo(() => new Intl.NumberFormat(meta.bcp47), [meta.bcp47]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      dir: meta.dir,
      meta,
      t,
      setLocale: setLocaleState,
      formatNumber: (value: number) => formatter.format(value),
    }),
    [formatter, locale, meta, t],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used inside LocaleProvider.');
  }
  return context;
}
