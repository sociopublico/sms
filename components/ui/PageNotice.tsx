"use client";

import Link from "next/link";
import { Notice } from "@sociopublico/ui-interna";
import { useI18n } from "@/lib/i18n/provider";

export function PageNotice({
  kind,
  text,
  clearHref,
}: {
  kind: "ok" | "error";
  text: string;
  clearHref?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-start justify-between gap-3">
      <Notice tone={kind === "ok" ? "ok" : "error"}>{text}</Notice>
      {clearHref ? (
        <Link href={clearHref} className="shrink-0 text-[var(--texto-secundario)]" aria-label={t.common.closeNotice}>
          ×
        </Link>
      ) : null}
    </div>
  );
}

export function noticeFromSearchParams(params: {
  notice?: string;
  noticeKind?: string;
}): { kind: "ok" | "error"; text: string } | null {
  const text = params.notice?.trim();
  if (!text) return null;
  return {
    kind: params.noticeKind === "error" ? "error" : "ok",
    text,
  };
}
