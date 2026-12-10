"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmProject } from "@/app/(app)/project-actions";
import { callAction } from "@/lib/action-error";
import { useI18n } from "@/lib/i18n/provider";

function Switch({
  on,
  disabled,
  pending,
  onClick,
}: {
  on: boolean;
  disabled?: boolean;
  pending?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-busy={pending || undefined}
      disabled={disabled}
      onClick={onClick}
      className={`relative h-7 w-12 shrink-0 rounded-full p-0 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        on ? "bg-cyan" : "bg-line"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-paper shadow transition-transform ${
          on ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function ConfirmProjectField() {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{t.confirm.label}</p>
        <p className="text-sm text-muted">{t.confirm.hint}</p>
      </div>
      <input type="hidden" name="confirmed" value={on ? "1" : "0"} />
      <label className="inline-flex items-center gap-2 text-sm text-navy">
        <span className="text-muted">{on ? t.common.on : t.common.off}</span>
        <Switch on={on} onClick={() => setOn((value) => !value)} />
      </label>
    </div>
  );
}

export function ConfirmProjectSwitch({
  projectId,
  confirmed,
  linked = false,
  canWrite,
}: {
  projectId: string;
  confirmed: boolean;
  linked?: boolean;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!confirmed && !canWrite) return null;

  function turnOn() {
    if (confirmed || pending || !canWrite) return;
    if (
      !window.confirm(
        linked ? t.confirm.linkedConfirm : t.confirm.freshConfirm,
      )
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await callAction(confirmProject(projectId));
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.confirm.failed);
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{t.confirm.label}</p>
          <p className="text-sm text-muted">
            {pending
              ? t.confirm.confirming
              : confirmed
                ? t.confirm.done
                : linked
                  ? t.confirm.linkedHint
                  : t.confirm.hint}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-navy">
          <span className="text-muted">{confirmed ? t.common.on : t.common.off}</span>
          <Switch on={confirmed} disabled={confirmed || !canWrite || pending} pending={pending} onClick={turnOn} />
        </label>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
