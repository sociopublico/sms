import { RevertAuditButton } from "./RevertAuditButton";

export function AuditDetail({
  summary,
  error,
  eventId,
  canRevert,
  reverted,
}: {
  summary: string;
  error: string | null;
  eventId: string;
  canRevert: boolean;
  reverted: boolean;
}) {
  return (
    <div className="space-y-2">
      {error ? <p className="text-sm text-danger">Error: {error}</p> : null}
      <p className="text-navy">{summary}</p>
      {reverted ? <p className="text-xs text-muted">Revertido</p> : null}
      {canRevert ? <RevertAuditButton eventId={eventId} /> : null}
    </div>
  );
}
