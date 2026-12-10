"use client";

import { useI18n } from "@/lib/i18n/provider";

export function RequiredMark() {
  const { t } = useI18n();
  return (
    <span className="text-[#e10600]" title={t.common.requiredMark}>
      {" "}
      *
    </span>
  );
}
