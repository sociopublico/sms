"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  disconnectDrive,
  importHoursSheet,
  registerDriveHoursFiles,
} from "@/app/(app)/drive-actions";
import { loadDriveHoursFile, markDriveHoursFileSkipped } from "@/app/(app)/hours-actions";
import { callAction } from "@/lib/action-error";
import { ConnectDriveButton } from "@/components/ConnectDriveButton";
import { Button } from "@/components/ui/Button";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageNotice } from "@/components/ui/PageNotice";
import { DRIVE_ROOT_FOLDER_ID } from "@/lib/drive-constants";
import { formatHoursLoadNotice } from "@/lib/hours-redirects";

type SyncFile = {
  id: string;
  fileName: string;
  folderName: string;
  personId: string | null;
  personName: string | null;
  inferredMonth: string | null;
  monthLabel: string | null;
  status: string;
  syncedAt: string | null;
  errorMessage: string | null;
};

type SyncGroup = {
  personName: string;
  loaded: number;
  pending: number;
  incompatible: number;
  files: SyncFile[];
};

export function HoursSyncPanel({
  driveConnected,
  connectedEmail,
  connectedAt,
  rootFolderId,
  banner,
  groups,
}: {
  driveConnected: boolean;
  connectedEmail: string | null;
  connectedAt: string | null;
  rootFolderId: string | null;
  banner?: { kind: "ok" | "error"; text: string } | null;
  groups: SyncGroup[];
}) {
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(!driveConnected);
  const [openPeople, setOpenPeople] = useState<Record<string, boolean>>({});
  const [pending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function togglePerson(name: string) {
    setOpenPeople((prev) => ({ ...prev, [name]: !prev[name] }));
  }

  function finishWithNotice(text: string, kind: "ok" | "error" = "ok") {
    const params = new URLSearchParams();
    params.set("notice", text);
    params.set("noticeKind", kind);
    router.replace(`/horas/sync?${params.toString()}`);
    router.refresh();
  }

  function run(key: string, action: () => Promise<string | void>) {
    setError(null);
    setBusyKey(key);
    startTransition(async () => {
      try {
        const message = await action();
        finishWithNotice(message || "Listo.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error");
      } finally {
        setBusyKey(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      {banner ? <PageNotice kind={banner.kind} text={banner.text} clearHref="/horas/sync" /> : null}

      <div className="flex justify-end">
        <button
          type="button"
          aria-expanded={settingsOpen}
          aria-label="Configuración de sync"
          onClick={() => setSettingsOpen((open) => !open)}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-navy transition-colors hover:bg-canvas hover:text-cyan ${
            settingsOpen ? "bg-canvas text-cyan" : ""
          }`}
        >
          <GearIcon />
        </button>
      </div>

      {settingsOpen ? (
        <div className="space-y-5 rounded-xl border border-line bg-paper p-5">
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-ink">Tu cuenta de Google</h2>
            <ConnectDriveButton />
            {driveConnected ? (
              <div className="space-y-1 text-sm text-muted">
                <p>
                  Conectada
                  {connectedEmail ? (
                    <>
                      {" "}
                      como <span className="font-medium text-ink">{connectedEmail}</span>
                    </>
                  ) : null}
                  {connectedAt ? (
                    <>
                      {" "}
                      · {new Date(connectedAt).toLocaleString("es-AR", { hour12: false })}
                    </>
                  ) : null}
                </p>
                <p className="break-all">
                  Carpeta: {rootFolderId || DRIVE_ROOT_FOLDER_ID}
                </p>
                <ConfirmDelete
                  label="tu conexión de Google"
                  title="¿Desconectar tu cuenta de Google?"
                  description="Se corta solo tu conexión. Las de las demás personas siguen igual."
                  confirmLabel="Desconectar"
                  triggerLabel="Desconectar"
                  triggerClassName="inline-flex items-center justify-center rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-navy hover:bg-canvas hover:text-navy disabled:cursor-not-allowed disabled:opacity-50"
                  action={async () => {
                    await callAction(disconnectDrive());
                    finishWithNotice("Tu cuenta de Google quedó desconectada.");
                  }}
                />
              </div>
            ) : (
              <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">
                Tu cuenta de Google no está conectada. Conectala para leer los CSV de horas.
              </p>
            )}
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="primary"
              disabled={pending || !driveConnected}
              onClick={() =>
                run("register", async () => {
                  const result = await callAction(registerDriveHoursFiles());
                  return `Estado actualizado: ${result.upserted} archivos · ${result.syncedHistorical} históricos · ${result.pending} pendientes.`;
                })
              }
            >
              {busyKey === "register" ? "Actualizando…" : "Actualizar estado CSVs"}
            </Button>
            <p className="text-sm text-muted">
              Relee las carpetas de Drive y actualiza qué CSV hay por persona (pending / ya
              cubiertos por el histórico).
            </p>
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                run("sheet", async () => {
                  const result = await callAction(importHoursSheet());
                  return (
                    `Tabla pisada: ${result.budgetsUpserted} PROY · ${result.entriesUpserted} entries` +
                    (result.skippedPersonRows ? ` · salteadas ${result.skippedPersonRows}` : "")
                  );
                })
              }
            >
              {busyKey === "sheet" ? "Importando…" : "Pisar tabla de horas"}
            </Button>
            <p className="text-sm text-muted">
              Vuelve a importar el sheet histórico (PROY + horas mensuales) y reemplaza esos datos
              en la base.
            </p>
          </section>
        </div>
      ) : null}

      {busyKey ? (
        <p className="text-sm text-muted" role="status">
          {busyKey === "register"
            ? "Actualizando el estado de los CSV…"
            : busyKey === "sheet"
              ? "Importando la planilla de horas…"
              : busyKey.startsWith("skip:")
                ? "Omitiendo el CSV…"
                : "Cargando el CSV…"}
        </p>
      ) : null}

      {error ? <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">{error}</p> : null}

      {!driveConnected ? (
        <p className="text-sm text-muted">
          Abrí la configuración (engranaje) y conectá tu cuenta de Google para actualizar CSVs.
        </p>
      ) : null}

      {groups.length === 0 ? (
        <EmptyState
          title="Todavía no hay CSVs indexados"
          description='Abrí el engranaje y usá “Actualizar estado CSVs”.'
        />
      ) : (
        <ul className="space-y-3">
          {groups.map((group) => {
            const open = Boolean(openPeople[group.personName]);
            return (
              <li key={group.personName} className="rounded-xl border border-line bg-paper">
                <button
                  type="button"
                  onClick={() => togglePerson(group.personName)}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left"
                  aria-expanded={open}
                >
                  <span className="text-muted" aria-hidden>
                    {open ? "▾" : "▸"}
                  </span>
                  <span className="min-w-0 flex-1 font-medium text-ink">{group.personName}</span>
                  <span className="flex flex-wrap gap-1.5">
                    <CountPill
                      label="cargados"
                      count={group.loaded}
                      className="bg-green/15 text-ink"
                    />
                    <CountPill
                      label="pendientes"
                      count={group.pending}
                      className="bg-cyan/10 text-cyan"
                    />
                    <CountPill
                      label="no compatibles"
                      count={group.incompatible}
                      className="bg-danger/10 text-ink"
                    />
                  </span>
                </button>

                {open ? (
                  <ul className="space-y-2 border-t border-line px-4 py-3">
                    {group.files.map((file) => (
                      <li
                        key={file.id}
                        className="flex flex-wrap items-center gap-2 text-sm"
                      >
                        <StatusBadge status={file.status} noMonth={!file.inferredMonth} />
                        <span className="min-w-0 flex-1 text-navy">
                          <span className="font-medium text-ink">
                            {file.monthLabel ?? "sin mes"}
                          </span>
                          <span className="text-muted"> · {file.fileName}</span>
                          {file.errorMessage ? (
                            <span className="mt-1 block rounded-md bg-danger/10 px-2 py-1 text-ink">{file.errorMessage}</span>
                          ) : null}
                        </span>
                        {file.status === "pending" || file.status === "error" ? (
                          <div className="flex gap-2">
                            {file.status === "error" || file.inferredMonth ? (
                              <Button
                                type="button"
                                variant="primary"
                                className="!px-3 !py-1.5 !text-xs"
                                disabled={pending || !file.personId}
                                onClick={() =>
                                  run(`load:${file.id}`, async () => {
                                    const result = await callAction(loadDriveHoursFile(file.id));
                                    return formatHoursLoadNotice(result.knownProjects, result.unknownProjects);
                                  })
                                }
                              >
                                {busyKey === `load:${file.id}` ? "Cargando…" : "Cargar"}
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              variant="ghost"
                              className="!px-3 !py-1.5 !text-xs"
                              disabled={pending}
                              onClick={() =>
                                run(`skip:${file.id}`, async () => {
                                  await callAction(markDriveHoursFileSkipped(file.id));
                                  return `Omitido: ${file.fileName}`;
                                })
                              }
                            >
                              {busyKey === `skip:${file.id}` ? "Omitiendo…" : "Skip"}
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CountPill({
  label,
  count,
  className,
}: {
  label: string;
  count: number;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${className}`}
    >
      {count} {label}
    </span>
  );
}

function StatusBadge({ status, noMonth }: { status: string; noMonth?: boolean }) {
  const gray = status === "skipped" || (status === "pending" && noMonth);
  const labels: Record<string, string> = {
    pending: noMonth ? "sin mes" : "pendiente",
    synced: "cargado",
    skipped: "skip",
    error: "no compatible",
    manual: "cargado manualmente",
  };
  const tone = gray
    ? "bg-line text-muted"
    : status === "synced" || status === "manual"
      ? "bg-green/15 text-ink"
      : status === "pending"
        ? "bg-cyan/10 text-cyan"
        : status === "error"
          ? "bg-danger/15 text-ink"
          : "bg-line text-muted";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {labels[status] ?? status}
    </span>
  );
}

function GearIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
