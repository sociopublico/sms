"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importHoursSheet, registerDriveHoursFiles } from "@/app/(app)/drive-actions";
import { loadDriveHoursFile, markDriveHoursFileSkipped } from "@/app/(app)/hours-actions";
import { callAction } from "@/lib/action-error";
import { ConnectDriveButton } from "@/components/ConnectDriveButton";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageNotice } from "@/components/ui/PageNotice";
import { formatHoursLoadNotice } from "@/lib/hours-redirects";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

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
  isAdmin,
  banner,
  groups,
}: {
  driveConnected: boolean;
  isAdmin: boolean;
  banner?: { kind: "ok" | "error"; text: string } | null;
  groups: SyncGroup[];
}) {
  const { t } = useI18n();
  const router = useRouter();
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
    router.replace(`/hours/sync?${params.toString()}`);
    router.refresh();
  }

  function run(key: string, action: () => Promise<string | void>) {
    setError(null);
    setBusyKey(key);
    startTransition(async () => {
      try {
        const message = await action();
        finishWithNotice(message || t.common.done);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.error);
      } finally {
        setBusyKey(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      {banner ? <PageNotice kind={banner.kind} text={banner.text} clearHref="/hours/sync" /> : null}

      {driveConnected ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            disabled={pending}
            onClick={() =>
              run("register", async () => {
                const result = await callAction(registerDriveHoursFiles());
                return fill(t.sync.updated, {
                  files: result.upserted,
                  historical: result.syncedHistorical,
                  pending: result.pending,
                });
              })
            }
          >
            {busyKey === "register" ? t.sync.refreshing : t.sync.refresh}
          </Button>
          {isAdmin ? (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                run("sheet", async () => {
                  const result = await callAction(importHoursSheet());
                  return fill(t.sync.overwritten, {
                    budgets: result.budgetsUpserted,
                    entries: result.entriesUpserted,
                    skipped: result.skippedPersonRows
                      ? fill(t.sync.skippedBit, { count: result.skippedPersonRows })
                      : "",
                  });
                })
              }
            >
              {busyKey === "sheet" ? t.sync.overwriting : t.sync.overwrite}
            </Button>
          ) : null}
        </div>
      ) : (
        <ConnectDriveButton />
      )}

      {busyKey ? (
        <p className="text-sm text-muted" role="status">
          {busyKey === "register"
            ? t.sync.refreshingLong
            : busyKey === "sheet"
              ? t.sync.overwritingLong
              : busyKey.startsWith("skip:")
                ? t.sync.skippingCsv
                : t.sync.loadingCsv}
        </p>
      ) : null}

      {error ? <p className="bg-[var(--feedback-error)] px-3 py-2 text-sm text-ink">{error}</p> : null}

      {driveConnected && groups.length === 0 ? (
        <EmptyState
          title={t.sync.emptyTitle}
          description={t.sync.emptyBody}
        />
      ) : driveConnected ? (
        <ul className="space-y-3">
          {groups.map((group) => {
            const open = Boolean(openPeople[group.personName]);
            return (
              <li key={group.personName} className="border border-line bg-paper">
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
                      label={t.sync.loaded}
                      count={group.loaded}
                      className="bg-green/15 text-ink"
                    />
                    <CountPill
                      label={t.sync.pending}
                      count={group.pending}
                      className="bg-cyan/10 text-[var(--texto)]"
                    />
                    <CountPill
                      label={t.sync.incompatible}
                      count={group.incompatible}
                      className="bg-[var(--feedback-error)] text-ink"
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
                            {file.monthLabel ?? t.sync.noMonth}
                          </span>
                          <span className="text-muted"> · {file.fileName}</span>
                          {file.errorMessage ? (
                            <span className="mt-1 block bg-[var(--feedback-error)] px-2 py-1 text-ink">{file.errorMessage}</span>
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
                                    return formatHoursLoadNotice(result.knownProjects, result.unknownProjects, t.sync);
                                  })
                                }
                              >
                                {busyKey === `load:${file.id}` ? t.sync.loading : t.sync.load}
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
                                  return fill(t.sync.skippedFile, { name: file.fileName });
                                })
                              }
                            >
                              {busyKey === `skip:${file.id}` ? t.sync.skipping : t.sync.skip}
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
      ) : null}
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
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium tabular-nums ${className}`}
    >
      {count} {label}
    </span>
  );
}

function StatusBadge({ status, noMonth }: { status: string; noMonth?: boolean }) {
  const { t } = useI18n();
  const gray = status === "skipped" || (status === "pending" && noMonth);
  const labels: Record<string, string> = {
    pending: noMonth ? t.sync.noMonth : t.sync.pendingStatus,
    synced: t.sync.synced,
    skipped: t.sync.skipped,
    error: t.sync.error,
    manual: t.sync.manual,
  };
  const tone = gray
    ? "bg-line text-muted"
    : status === "synced" || status === "manual"
      ? "bg-green/15 text-ink"
      : status === "pending"
        ? "bg-cyan/10 text-[var(--texto)]"
        : status === "error"
          ? "bg-[var(--feedback-error)] text-ink"
          : "bg-line text-muted";
  return (
    <span className={`inline-flex px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {labels[status] ?? status}
    </span>
  );
}

