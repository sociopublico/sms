"use server";

import { revalidatePath } from "next/cache";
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
  const eventId = String(formData.get("eventId") ?? "").trim();
  if (!eventId) return { error: "Falta el registro." };
  try {
    await withAudit(
      "audit.revert",
      async () => {
        const supabase = await createClient();
        const { error } = await supabase.rpc("revert_audit_event", { p_id: eventId });
        if (error) throw new Error(error.message);
      },
      { eventId },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo revertir.";
    return { error: message };
  }
  revalidatePath("/", "layout");
  return null;
}
