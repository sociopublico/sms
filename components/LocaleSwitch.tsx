"use client";

import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n/locale";
import { useI18n } from "@/lib/i18n/provider";

export function LocaleSwitch({ className = "" }: { className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();

  function choose(next: Locale) {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div className={`inline-flex items-center gap-1.5 text-sm ${className}`} role="group" aria-label={t.common.language}>
      {(["es", "en"] as const).map((code, index) => (
        <span key={code} className="inline-flex items-center gap-1.5">
          {index > 0 ? <span className="text-line">|</span> : null}
          <button
            type="button"
            aria-pressed={locale === code}
            onClick={() => choose(code)}
            className={locale === code ? "font-medium text-cyan" : "text-navy hover:text-cyan"}
          >
            {code.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
