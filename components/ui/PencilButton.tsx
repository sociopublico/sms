"use client";

import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export function PencilButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      aria-label={fill(t.common.editNamed, { name })}
      title={t.common.edit}
      onClick={onClick}
      className="inline-flex h-8 w-8 items-center justify-center text-muted hover:bg-canvas hover:text-navy"
    >
      <PencilIcon />
    </button>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      <path strokeLinecap="round" d="M12 20h9" />
    </svg>
  );
}
