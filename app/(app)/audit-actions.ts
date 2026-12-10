"use server";

import { revalidatePath } from "next/cache";
import { err } from "@/lib/i18n/server";
import { requireAdmin } from "@/lib/auth";
import { logPageView as writePageView, withAudit } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";

export async function logPageView(path: string) {
  await writePageView(path);
}

export async function revertAuditEvent(
  _prev: { error: string } | null,
  formData: FormData,
): Promise<{ error: string } | null> {
  await requireAdmin();
  const eventIds = String(formData.get("eventIds") ?? formData.get("eventId") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!eventIds.length) return { error: await err("auditMissing") };
  try {
    await withAudit(
      "audit.revert",
      async () => {
        const supabase = await createClient();
        const { error } = await supabase.rpc("revert_audit_events", { p_ids: eventIds });
        if (error) throw new Error(error.message);
      },
      { eventIds },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo revertir.";
    return { error: message };
  }
  revalidatePath("/", "layout");
  return null;
}
