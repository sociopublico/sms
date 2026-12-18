import { RevertAuditButton } from "./RevertAuditButton";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";

export async function AuditDetail({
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
  const { t } = await getI18n();
  return (
    <div className="space-y-2">
      {error ? <p className="bg-[var(--feedback-error)] px-3 py-2 text-sm text-ink">{fill(t.log.errorLine, { error })}</p> : null}
      {summary ? <p className="text-navy">{summary}</p> : null}
      {reverted ? <p className="text-xs text-muted">{t.log.reverted}</p> : null}
      {canRevert ? <RevertAuditButton eventIds={eventIds} /> : null}
    </div>
  );
}
