"use client";

import { useRef, useState, useTransition } from "react";
import { Badge } from "@/components/ui/Badge";
import { ROLE_OPTIONS, type RoleValue } from "@/lib/app-roles";
import { useI18n } from "@/lib/i18n/provider";

export { ROLE_OPTIONS, type RoleValue } from "@/lib/app-roles";

export function RoleSelect({
  value,
  disabled,
  onChange,
}: {
  value: RoleValue;
  disabled?: boolean;
  onChange: (role: RoleValue) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const { t } = useI18n();
  const label = (role: RoleValue) => t.roles[role];

  if (disabled) {
    return <Badge status={value}>{label(value)}</Badge>;
  }

  return (
    <div ref={box} className="relative inline-block">
      <button type="button" disabled={pending} onClick={() => setOpen((v) => !v)} className="cursor-pointer">
        <Badge status={value}>{label(value)}</Badge>
      </button>
      {open ? (
        <div className="sms-panel absolute z-50 mt-1 min-w-44 p-1">
          {ROLE_OPTIONS.map((role) => (
            <button
              key={role}
              type="button"
              className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-[var(--texto)] hover:bg-[var(--hover-fondo)]"
              onClick={() => {
                setOpen(false);
                if (role === value) return;
                startTransition(async () => {
                  await onChange(role);
                });
              }}
            >
              <Badge status={role}>{label(role)}</Badge>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
