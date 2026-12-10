export const LOCALE_COOKIE = "sms-locale";
export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string | undefined | null): value is Locale {
  return value === "es" || value === "en";
}

export function localeTag(locale: Locale) {
  return locale === "en" ? "en-US" : "es-AR";
}

export function compareLocale(locale: Locale) {
  return locale === "en" ? "en" : "es";
}
