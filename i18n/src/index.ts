import i18n from 'i18next';
import { getLocales } from 'expo-localization';
import { useCallback, useSyncExternalStore } from 'react';
import { initReactI18next, useTranslation } from 'react-i18next';

import { englishStrings } from './EnglishStrings';
import { hindiStrings } from './HindiStrings';
import { teluguStrings } from './TeluguStrings';

export const LANGUAGES = ['en', 'hi', 'te'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు' };

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof englishStrings };
  }
}

function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/** Phone language if we support it, otherwise English (as Uber does: no language screen). */
export function detectDeviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return isLanguage(code) ? code : 'en';
}

let persist: ((lang: Language) => void) | undefined;

/** Initialise synchronously so the first screen already has text. Call once at app start. */
export function initI18n(options: { language?: Language; onLanguageChange?: (lang: Language) => void } = {}) {
  persist = options.onLanguageChange;
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: { en: { translation: englishStrings }, hi: { translation: hindiStrings }, te: { translation: teluguStrings } },
      lng: options.language ?? detectDeviceLanguage(),
      fallbackLng: 'en',
      supportedLngs: [...LANGUAGES],
      interpolation: { escapeValue: false },
      initAsync: false,
    });
  }
  return i18n;
}

function subscribe(onChange: () => void) {
  i18n.on('languageChanged', onChange);
  return () => i18n.off('languageChanged', onChange);
}

function currentLanguage(): Language {
  return isLanguage(i18n.language) ? i18n.language : 'en';
}

/** Current language and a setter that also saves the choice. */
export function useLanguage() {
  const language = useSyncExternalStore(subscribe, currentLanguage, currentLanguage);
  const setLanguage = useCallback((lang: Language) => {
    void i18n.changeLanguage(lang);
    persist?.(lang);
  }, []);
  return { language, setLanguage };
}

export function setLanguage(lang: Language) {
  if (isLanguage(lang) && lang !== currentLanguage()) void i18n.changeLanguage(lang);
}

export { isLanguage, useTranslation, i18n };
