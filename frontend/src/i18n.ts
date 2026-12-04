import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeName: 'English' },
  { code: 'mr', label: 'Marathi', nativeName: 'मराठी' },
  { code: 'hi', label: 'Hindi', nativeName: 'हिन्दी' },
] as const;

export type SupportedLanguage = 'en' | 'mr' | 'hi';

const LANGUAGE_STORAGE_KEY = 'gym_user_language';

const localeLoaders: Record<'hi' | 'mr', () => Promise<{ default: Record<string, unknown> }>> = {
  hi: () => import('./locales/hi.json'),
  mr: () => import('./locales/mr.json'),
};

function detectInitialLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'mr' || saved === 'hi') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }

  if (typeof navigator !== 'undefined') {
    const navLang = (navigator.language || navigator.languages?.[0] || '').toLowerCase();
    if (navLang.startsWith('mr')) return 'mr';
    if (navLang.startsWith('hi')) return 'hi';
  }

  return 'en';
}

const initialLanguage = detectInitialLanguage();

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
    },
    lng: initialLanguage,
    fallbackLng: 'en',
    supportedLngs: ['en', 'mr', 'hi'],
    interpolation: {
      escapeValue: false, // React already escapes values
    },
    missingKeyHandler: (lngs, _ns, key) => {
      if (import.meta.env?.DEV) {
        console.warn(`[i18n missing key] "${key}" for languages:`, lngs);
      }
    },
    saveMissing: false,
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
    },
  });

export async function ensureLocaleLoaded(lang: string): Promise<void> {
  if (lang !== 'hi' && lang !== 'mr') return;
  if (i18n.hasResourceBundle(lang, 'translation')) return;

  const mod = await localeLoaders[lang]();
  i18n.addResourceBundle(lang, 'translation', mod.default, true, true);
}

export async function setAppLanguage(lang: string, storageKey = LANGUAGE_STORAGE_KEY): Promise<void> {
  const code: SupportedLanguage = lang === 'hi' || lang === 'mr' ? lang : 'en';
  try {
    await ensureLocaleLoaded(code);
  } catch {
    // keep fallback 'en' if bundle fails to load offline
  }
  await i18n.changeLanguage(code);
  if (storageKey) {
    try {
      localStorage.setItem(storageKey, code);
    } catch {
      // ignore storage errors
    }
  }
}

export async function initI18n(): Promise<void> {
  if (initialLanguage === 'en') return;

  const timeoutPromise = new Promise<void>((resolve) => {
    setTimeout(resolve, 2000);
  });

  const loadPromise = (async () => {
    try {
      await ensureLocaleLoaded(initialLanguage);
      await i18n.changeLanguage(initialLanguage);
    } catch {
      // fall back cleanly to en
    }
  })();

  await Promise.race([loadPromise, timeoutPromise]);
}

// Keep html tag lang attribute in sync
if (typeof document !== 'undefined') {
  document.documentElement.lang = i18n.language || 'en';
  i18n.on('languageChanged', (lng) => {
    document.documentElement.lang = lng;
  });
}

export default i18n;
