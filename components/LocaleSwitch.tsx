"use client";

import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n/locale";
import { useI18n } from "@/lib/i18n/provider";

export function LocaleSwitch({
  className = "",
  stacked = false,
}: {
  className?: string;
  stacked?: boolean;
}) {
  const { locale, t } = useI18n();
  const router = useRouter();

  function choose(next: Locale) {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div
      className={`${stacked ? "sms-locale-stacked" : "inline-flex items-center gap-1.5"} ${className}`.trim()}
      role="group"
      aria-label={t.common.language}
    >
      {(["es", "en"] as const).map((code, index) => (
        <span key={code} className={stacked ? "sms-locale-stacked-item" : "inline-flex items-center gap-1.5"}>
          {!stacked && index > 0 ? <span className="text-line">|</span> : null}
          <button
            type="button"
            aria-pressed={locale === code}
            onClick={() => choose(code)}
            className={locale === code ? "sms-nav-current" : "text-[var(--texto)] hover:bg-[var(--hover-fondo)]"}
          >
            {code.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
