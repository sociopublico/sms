import { cache } from "react";
import { cookies } from "next/headers";
import { en } from "@/lib/i18n/dict/en";
import { es } from "@/lib/i18n/dict/es";
import { fill } from "@/lib/i18n/fill";
import { isLocale, LOCALE_COOKIE, type Locale } from "@/lib/i18n/locale";
import type { Dictionary } from "@/lib/i18n/types";

export type { Dictionary } from "@/lib/i18n/types";
export { fill };
export { compareLocale, localeTag, LOCALE_COOKIE, type Locale } from "@/lib/i18n/locale";

export const getI18n = cache(async function getI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const jar = await cookies();
  const raw = jar.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(raw) ? raw : "es";
  return { locale, t: locale === "en" ? en : es };
});

export async function getDictionary() {
  return (await getI18n()).t;
}

export async function getLocale() {
  return (await getI18n()).locale;
}

export async function err(
  key: keyof Dictionary["errors"],
  vars?: Record<string, string | number | null | undefined>,
) {
  const template = (await getDictionary()).errors[key];
  return vars ? fill(template, vars) : template;
}
