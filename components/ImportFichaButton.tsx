"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importProjectFicha } from "@/app/(app)/project-actions";
import { callAction } from "@/lib/action-error";
import { Button } from "@/components/ui/Button";
import { fieldControlClass } from "@/components/ui/Field";

export function ImportFichaButton({
  projectId,
  fichaUrl,
}: {
  projectId: string;
  fichaUrl: string | null;
}) {
  const saved = fichaUrl?.trim() ?? "";
  const router = useRouter();
  const [other, setOther] = useState(!saved);
  const [url, setUrl] = useState(saved);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    const target = (other ? url : saved).trim();
    if (!target) {
      setOther(true);
      setError("Pegá la URL del spreadsheet.");
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await callAction(importProjectFicha(projectId, target));
        setMessage(result.summary);
        setOther(false);
        setUrl(target);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo importar");
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="primary" disabled={pending} onClick={run}>
          {pending ? "Importando…" : "Importar de ficha spreadsheet"}
        </Button>
        {saved ? (
          <button
            type="button"
            className="text-xs text-cyan hover:underline"
            onClick={() => setOther((value) => !value)}
          >
            {other ? "Usar la URL guardada" : "Usar otra URL"}
          </button>
        ) : null}
      </div>
      {other ? (
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://docs.google.com/spreadsheets/d/…"
          className={fieldControlClass}
          inputMode="url"
        />
      ) : null}
      {message ? <p className="text-sm text-ink">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
