"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n/locale";
import type { Dictionary } from "@/lib/i18n/types";

const I18nContext = createContext<{ locale: Locale; t: Dictionary } | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Dictionary;
  children: React.ReactNode;
}) {
  return <I18nContext.Provider value={{ locale, t: messages }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n necesita I18nProvider");
  return value;
}
