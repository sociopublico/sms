"use server";

import { revalidatePath } from "next/cache";
import { err } from "@/lib/i18n/server";
import { requireAdmin, type AppRole } from "@/lib/auth";
import { toSocioEmail } from "@/lib/emails";
import { createClient } from "@/lib/supabase/server";
import { formPayload, withAudit } from "@/lib/audit";

async function parseRole(raw: string): Promise<AppRole> {
  if (raw === "admin" || raw === "pmom" || raw === "pm" || raw === "staff" || raw === "member") return raw;
  throw new Error(await err("roleInvalid"));
}

function parsePersonId(raw: FormDataEntryValue | null): string | null {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  return value;
}

export async function addUser(formData: FormData) {
  const email = await toSocioEmail(String(formData.get("local_part") ?? ""));
  const role = await parseRole(String(formData.get("role") ?? "member"));
  const personId = parsePersonId(formData.get("person_id"));
  return withAudit(
    "users.add_user",
    async () => {
      await requireAdmin();
      const supabase = await createClient();
      const { error } = await supabase.rpc("set_app_role", {
        p_email: email,
        p_role: role,
        p_person_id: personId,
        p_set_person: true,
      });
      if (error) throw new Error(error.message);
      revalidatePath("/users");
    },
    formPayload(formData),
    { type: "user", id: email },
  );
}

export async function setUserRole(email: string, role: AppRole) {
  const normalized = await toSocioEmail(email);
  return withAudit(
    "users.set_role",
    async () => {
      await requireAdmin();
      const supabase = await createClient();
      const { error } = await supabase.rpc("set_app_role", {
        p_email: normalized,
        p_role: role,
      });
      if (error) throw new Error(error.message);
      revalidatePath("/users");
    },
    { email: normalized, role },
    { type: "user", id: normalized },
  );
}

export async function setUserPerson(email: string, personId: string | null) {
  const normalized = await toSocioEmail(email);
  return withAudit(
    "users.set_person",
    async () => {
      await requireAdmin();
      const supabase = await createClient();
      const { error } = await supabase.rpc("set_user_person", {
        p_email: normalized,
        p_person_id: personId,
      });
      if (error) throw new Error(error.message);
      revalidatePath("/users");
    },
    { email: normalized, person_id: personId },
    { type: "user", id: normalized },
  );
}
