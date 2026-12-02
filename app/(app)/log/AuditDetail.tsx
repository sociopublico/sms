import { RevertAuditButton } from "./RevertAuditButton";

export function AuditDetail({
  summary,
  error,
  eventIds,
  canRevert,
  reverted,
}: {
  summary: string;
  error: string | null;
  eventIds: string;
  canRevert: boolean;
  reverted: boolean;
}) {
  return (
    <div className="space-y-2">
      {error ? <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">Error: {error}</p> : null}
      {summary ? <p className="text-navy">{summary}</p> : null}
      {reverted ? <p className="text-xs text-muted">Revertido</p> : null}
      {canRevert ? <RevertAuditButton eventIds={eventIds} /> : null}
    </div>
  );
}
