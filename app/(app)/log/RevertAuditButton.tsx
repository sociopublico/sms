"use client";

import { useActionState } from "react";
import { revertAuditEvent } from "@/app/(app)/audit-actions";
import { useI18n } from "@/lib/i18n/provider";

export function RevertAuditButton({ eventIds }: { eventIds: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(revertAuditEvent, null);

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(t.log.confirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="eventIds" value={eventIds} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-navy hover:bg-canvas disabled:opacity-50"
      >
        {pending ? t.log.reverting : t.log.revert}
      </button>
      {state?.error ? <p className="mt-1 rounded-md bg-danger/10 px-2 py-1 text-xs text-ink">{state.error}</p> : null}
    </form>
  );
}
