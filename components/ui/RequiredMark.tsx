"use client";

import { useI18n } from "@/lib/i18n/provider";

export function RequiredMark() {
  const { t } = useI18n();
  return (
    <span className="text-[var(--texto)]" title={t.common.requiredMark}>
      {" "}
      *
    </span>
  );
}
