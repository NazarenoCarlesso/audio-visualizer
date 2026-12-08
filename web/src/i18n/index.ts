import { Locale, TRANSLATIONS, TranslationDictionary } from "./translations";

export type { Locale, TranslationDictionary };
export { TRANSLATIONS };

export const LOCALE_STORAGE_KEY = "audio-visualizer:locale";

const isLocale = (value: string | null | undefined): value is Locale =>
  value === "es" || value === "en";

export const detectInitialLocale = (): Locale => {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return "en";
};

let currentLocale: Locale = detectInitialLocale();
const listeners = new Set<(locale: Locale) => void>();

const syncDocumentMetadata = (locale: Locale) => {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.title = TRANSLATIONS[locale].app.title;
};

syncDocumentMetadata(currentLocale);

export const getLocale = (): Locale => currentLocale;

export const t = (): TranslationDictionary => TRANSLATIONS[currentLocale];

export const setLocale = (locale: Locale): void => {
  if (locale === currentLocale) return;
  currentLocale = locale;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
  syncDocumentMetadata(locale);
  for (const listener of listeners) {
    listener(locale);
  }
};

export const onLocaleChange = (listener: (locale: Locale) => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
