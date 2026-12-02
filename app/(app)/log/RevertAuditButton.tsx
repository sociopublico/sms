"use client";

import { useActionState } from "react";
import { revertAuditEvent } from "@/app/(app)/audit-actions";

export function RevertAuditButton({ eventIds }: { eventIds: string }) {
  const [state, action, pending] = useActionState(revertAuditEvent, null);

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm("¿Revertir este cambio?")) event.preventDefault();
      }}
    >
      <input type="hidden" name="eventIds" value={eventIds} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-navy hover:bg-canvas disabled:opacity-50"
      >
        {pending ? "Revirtiendo…" : "Revertir"}
      </button>
      {state?.error ? <p className="mt-1 rounded-md bg-danger/10 px-2 py-1 text-xs text-ink">{state.error}</p> : null}
    </form>
  );
}
