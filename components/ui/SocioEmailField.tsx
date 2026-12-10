"use client";

import { useI18n } from "@/lib/i18n/provider";
import { fieldControlClass } from "@/components/ui/Field";

export function SocioEmailField({
  name = "local_part",
  defaultValue = "",
}: {
  name?: string;
  defaultValue?: string;
}) {
  const { t } = useI18n();
  return (
    <span className={`${fieldControlClass} flex items-center gap-0 p-0 focus-within:border-cyan`}>
      <input
        name={name}
        required
        autoComplete="username"
        placeholder={t.users.mailPlaceholder}
        defaultValue={defaultValue}
        className="min-w-0 flex-1 !w-auto border-0 bg-transparent px-3 py-2 text-sm text-navy outline-none placeholder:text-[#9a9a9a]"
      />
      <span className="shrink-0 pr-3 text-sm text-muted">@sociopublico.com</span>
    </span>
  );
}
