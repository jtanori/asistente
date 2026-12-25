import es from "./messages/es.json";
import en from "./messages/en.json";

export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";
export const LOCALE_STORAGE_KEY = "ab.ui.locale.v1";

export type MessageKey = keyof typeof es;
export type TranslateVars = Record<string, string | number>;
export type Translator = (key: MessageKey, vars?: TranslateVars) => string;

const dictionaries: Record<Locale, Record<string, string>> = { es, en };

export function isLocale(value: unknown): value is Locale {
  return value === "es" || value === "en";
}

export function normalizeLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function readStoredLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    return normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function writeStoredLocale(locale: Locale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, normalizeLocale(locale));
  } catch {
    // Storage may be unavailable (private mode/quota); locale stays in memory.
  }
}

export function translate(
  locale: Locale | string | null | undefined,
  key: MessageKey | string,
  vars?: TranslateVars,
): string {
  const active = normalizeLocale(locale);
  const template =
    dictionaries[active]?.[key] ?? dictionaries[DEFAULT_LOCALE][key] ?? key;
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined || value === null ? match : String(value);
  });
}

export function createTranslator(locale: Locale): Translator {
  return (key, vars) => translate(locale, key, vars);
}

export function formatUiLocale(locale: Locale): string {
  return locale === "en" ? "en-US" : "es-MX";
}
