"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmProject } from "@/app/(app)/project-actions";
import { callAction } from "@/lib/action-error";

const HINT =
  "Crea la fila del proyecto y una por cada persona del equipo en la planilla de horas. No se puede deshacer. Si después sumás a alguien, se agrega su fila; si lo sacás del equipo, la fila queda.";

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
  const [on, setOn] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">Confirmado</p>
        <p className="text-sm text-muted">{HINT}</p>
      </div>
      <input type="hidden" name="confirmed" value={on ? "1" : "0"} />
      <label className="inline-flex items-center gap-2 text-sm text-navy">
        <span className="text-muted">{on ? "On" : "Off"}</span>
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
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!confirmed && !canWrite) return null;

  function turnOn() {
    if (confirmed || pending || !canWrite) return;
    if (
      !window.confirm(
        linked
          ? "Este proyecto ya tiene vínculo de horas. Confirmarlo no crea filas nuevas. No se puede deshacer."
          : "Al confirmar se crean las filas del proyecto y de su equipo en la planilla de horas. No se puede deshacer.",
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
        setError(err instanceof Error ? err.message : "No se pudo confirmar");
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">Confirmado</p>
          <p className="text-sm text-muted">
            {pending
              ? "Confirmando…"
              : confirmed
                ? "Quedó en la planilla de horas."
                : linked
                  ? "Ya tiene vínculo de horas. Confirmar no agrega filas en la planilla."
                  : HINT}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-navy">
          <span className="text-muted">{confirmed ? "On" : "Off"}</span>
          <Switch on={confirmed} disabled={confirmed || !canWrite || pending} pending={pending} onClick={turnOn} />
        </label>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
