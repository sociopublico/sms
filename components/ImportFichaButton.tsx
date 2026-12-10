"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importProjectFicha } from "@/app/(app)/project-actions";
import { callAction } from "@/lib/action-error";
import { Button } from "@/components/ui/Button";
import { fieldControlClass } from "@/components/ui/Field";
import { useI18n } from "@/lib/i18n/provider";

export function ImportFichaButton({
  projectId,
  fichaUrl,
}: {
  projectId: string;
  fichaUrl: string | null;
}) {
  const { t } = useI18n();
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
      setError(t.importFicha.paste);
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
        setError(err instanceof Error ? err.message : t.importFicha.failed);
      }
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="primary" disabled={pending} onClick={run}>
          {pending ? t.importFicha.importing : t.importFicha.button}
        </Button>
        {saved ? (
          <button
            type="button"
            className="text-xs text-cyan hover:underline"
            onClick={() => setOther((value) => !value)}
          >
            {other ? t.importFicha.useSaved : t.importFicha.useOther}
          </button>
        ) : null}
      </div>
      {other ? (
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder={t.importFicha.placeholder}
          className={fieldControlClass}
          inputMode="url"
        />
      ) : null}
      {message ? <p className="text-sm text-ink">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
