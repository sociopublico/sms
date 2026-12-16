"use server";

import { revalidatePath } from "next/cache";
import { err } from "@/lib/i18n/server";
import { requireSession } from "@/lib/auth";
import { toSocioEmail } from "@/lib/emails";
import { createClient } from "@/lib/supabase/server";
import { formPayload, withAudit } from "@/lib/audit";

type Db = Awaited<ReturnType<typeof createClient>>;

async function assertWrite() {
  const session = await requireSession();
  if (!session.canEditPeople) throw new Error(await err("noEdit"));
  return createClient();
}

export async function upsertPerson(formData: FormData) {
  return withAudit(
    "catalog.upsert_person",
    async () => {
      const supabase = await assertWrite();
      const id = String(formData.get("id") ?? "");
      const displayName = String(formData.get("display_name") ?? "").trim();
      const roleIds = formData.getAll("role_ids").map(String).filter(Boolean);
      if (!displayName) throw new Error(await err("nameRequired"));

      let personId = id;
      if (id) {
        const { error } = await supabase.from("people").update({ display_name: displayName }).eq("id", id);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase
          .from("people")
          .insert({ display_name: displayName })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        personId = data.id;
      }

      await supabase.from("person_roles").delete().eq("person_id", personId);
      if (roleIds.length) {
        const { error } = await supabase
          .from("person_roles")
          .insert(roleIds.map((role_id) => ({ person_id: personId, role_id })));
        if (error) throw new Error(error.message);
      }
      revalidatePath("/people");
    },
    formPayload(formData),
    { type: "person", id: String(formData.get("id") ?? "") || undefined },
  );
}

export async function setPersonHidden(personId: string, hidden: boolean) {
  return withAudit(
    "catalog.set_person_hidden",
    async () => {
      const supabase = await assertWrite();
      const { error } = await supabase.from("people").update({ hidden }).eq("id", personId);
      if (error) throw new Error(error.message);
      revalidatePath("/people");
      revalidatePath("/workload");
      revalidatePath("/timeline");
    },
    { personId, hidden },
    { type: "person", id: personId },
  );
}

export async function setPersonLead(personId: string, isLead: boolean) {
  return withAudit(
    "catalog.set_person_lead",
    async () => {
      const supabase = await assertWrite();
      const { error } = await supabase.from("people").update({ is_lead: isLead }).eq("id", personId);
      if (error) throw new Error(error.message);
      revalidatePath("/people");
      revalidatePath("/workload");
    },
    { personId, isLead },
    { type: "person", id: personId },
  );
}

function uniqueMessage(error: { code?: string; message: string }, message: string) {
  return error.code === "23505" ? message : error.message;
}

async function syncPersonUser(supabase: Db, personId: string, nextEmail: string | null) {
  const [{ data: profiles, error: profileError }, { data: invited, error: invitedError }] = await Promise.all([
    supabase.from("profiles").select("email").eq("person_id", personId),
    supabase.from("app_emails").select("email").eq("person_id", personId),
  ]);
  if (profileError) throw new Error(profileError.message);
  if (invitedError) throw new Error(invitedError.message);

  const current = new Set<string>();
  for (const row of profiles ?? []) {
    if (row.email) current.add(row.email.toLowerCase());
  }
  for (const row of invited ?? []) {
    if (row.email) current.add(row.email.toLowerCase());
  }

  const wanted = nextEmail?.toLowerCase() ?? null;
  for (const email of current) {
    if (email === wanted) continue;
    const { error } = await supabase.rpc("set_user_person", { p_email: email, p_person_id: null });
    if (error) throw new Error(error.message);
  }
  if (wanted && !current.has(wanted)) {
    const { error } = await supabase.rpc("set_user_person", { p_email: wanted, p_person_id: personId });
    if (error) throw new Error(error.message);
  }
}

export async function updatePerson(personId: string, formData: FormData) {
  return withAudit(
    "catalog.upsert_person",
    async () => {
      const supabase = await assertWrite();
      const displayName = String(formData.get("display_name") ?? "").trim();
      const roleIds = [...new Set(formData.getAll("role_ids").map(String).filter(Boolean))];
      const isLead = formData.get("is_lead") === "on";
      const rawEmail = String(formData.get("user_email") ?? "").trim();
      if (!displayName) throw new Error(await err("nameRequired"));
      if (displayName.length > 80) throw new Error(await err("nameTooLong"));
      const nextEmail = rawEmail ? await toSocioEmail(rawEmail) : null;

      const { error } = await supabase
        .from("people")
        .update({ display_name: displayName, is_lead: isLead })
        .eq("id", personId);
      if (error) throw new Error(uniqueMessage(error, await err("personExists")));

      const { error: clearError } = await supabase.from("person_roles").delete().eq("person_id", personId);
      if (clearError) throw new Error(clearError.message);
      if (roleIds.length) {
        const { error: roleError } = await supabase
          .from("person_roles")
          .insert(roleIds.map((role_id) => ({ person_id: personId, role_id })));
        if (roleError) throw new Error(roleError.message);
      }

      await syncPersonUser(supabase, personId, nextEmail);

      revalidatePath("/people");
      revalidatePath("/users");
      revalidatePath("/timeline");
      revalidatePath("/workload");
    },
    formPayload(formData),
    { type: "person", id: personId },
  );
}

export async function renamePerson(personId: string, formData: FormData) {
  return withAudit(
    "catalog.rename_person",
    async () => {
      const supabase = await assertWrite();
      const displayName = String(formData.get("display_name") ?? "").trim();
      if (!displayName) throw new Error(await err("nameRequired"));
      if (displayName.length > 80) throw new Error(await err("nameTooLong"));
      const { error } = await supabase.from("people").update({ display_name: displayName }).eq("id", personId);
      if (error) throw new Error(uniqueMessage(error, await err("personExists")));
      revalidatePath("/people");
      revalidatePath("/users");
      revalidatePath("/timeline");
      revalidatePath("/workload");
    },
    formPayload(formData),
    { type: "person", id: personId },
  );
}

export async function upsertRole(formData: FormData) {
  return withAudit(
    "catalog.upsert_role",
    async () => {
      const supabase = await assertWrite();
      const id = String(formData.get("id") ?? "");
      const name = String(formData.get("name") ?? "").trim();
      const alwaysOnDuty = formData.get("always_on_duty") === "on";
      const syncTasks = formData.get("sync_tasks") === "1";
      const taskIds = [...new Set(formData.getAll("task_ids").map(String).filter(Boolean))];
      if (!name) throw new Error(await err("nameRequired"));

      let roleId = id;
      if (id) {
        const { error } = await supabase
          .from("roles")
          .update({ name, always_on_duty: alwaysOnDuty, deleted_at: null })
          .eq("id", id);
        if (error) throw new Error(uniqueMessage(error, await err("roleExists")));
      } else {
        const { data: archived } = await supabase
          .from("roles")
          .select("id")
          .eq("name", name)
          .not("deleted_at", "is", null)
          .maybeSingle();
        if (archived) {
          roleId = archived.id;
          const { error } = await supabase
            .from("roles")
            .update({ always_on_duty: alwaysOnDuty, deleted_at: null })
            .eq("id", roleId);
          if (error) throw new Error(error.message);
        } else {
          const { data, error } = await supabase
            .from("roles")
            .insert({ name, always_on_duty: alwaysOnDuty })
            .select("id")
            .single();
          if (error) throw new Error(uniqueMessage(error, await err("roleExists")));
          roleId = data.id;
        }
      }

      if (syncTasks && roleId) {
        const { data: existing, error: readError } = await supabase
          .from("task_roles")
          .select("task_id")
          .eq("role_id", roleId);
        if (readError) throw new Error(readError.message);
        const current = new Set((existing ?? []).map((row) => row.task_id));
        const wanted = new Set(taskIds);
        const add = taskIds.filter((taskId) => !current.has(taskId));
        const remove = [...current].filter((taskId) => !wanted.has(taskId));
        if (add.length) {
          const { error } = await supabase
            .from("task_roles")
            .insert(add.map((task_id) => ({ task_id, role_id: roleId })));
          if (error) throw new Error(error.message);
        }
        if (remove.length) {
          const { error } = await supabase
            .from("task_roles")
            .delete()
            .eq("role_id", roleId)
            .in("task_id", remove);
          if (error) throw new Error(error.message);
        }
      }

      revalidatePath("/roles");
      revalidatePath("/tasks");
      revalidatePath("/workload");
    },
    formPayload(formData),
    { type: "role", id: String(formData.get("id") ?? "") || undefined },
  );
}

export async function archiveRole(roleId: string) {
  return withAudit(
    "catalog.archive_role",
    async () => {
      const supabase = await assertWrite();
      const { error } = await supabase
        .from("roles")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", roleId);
      if (error) throw new Error(error.message);
      revalidatePath("/roles");
      revalidatePath("/workload");
    },
    { roleId },
    { type: "role", id: roleId },
  );
}

export async function upsertTask(formData: FormData) {
  return withAudit(
    "catalog.upsert_task",
    async () => {
      const supabase = await assertWrite();
      const id = String(formData.get("id") ?? "");
      const name = String(formData.get("name") ?? "").trim();
      const color = String(formData.get("color") ?? "#208FFF");
      const roleIds = formData.getAll("role_ids").map(String).filter(Boolean);
      if (!name) throw new Error(await err("nameRequired"));

      let taskId = id;
      if (id) {
        const { error } = await supabase.from("tasks").update({ name, color, deleted_at: null }).eq("id", id);
        if (error) throw new Error(error.message);
      } else {
        const { data: archived } = await supabase
          .from("tasks")
          .select("id")
          .eq("name", name)
          .not("deleted_at", "is", null)
          .maybeSingle();
        if (archived) {
          taskId = archived.id;
          const { error } = await supabase
            .from("tasks")
            .update({ color, deleted_at: null })
            .eq("id", taskId);
          if (error) throw new Error(error.message);
        } else {
          const { data, error } = await supabase.from("tasks").insert({ name, color }).select("id").single();
          if (error) throw new Error(error.message);
          taskId = data.id;
        }
      }

      await supabase.from("task_roles").delete().eq("task_id", taskId);
      if (roleIds.length) {
        const { error } = await supabase
          .from("task_roles")
          .insert(roleIds.map((role_id) => ({ task_id: taskId, role_id })));
        if (error) throw new Error(error.message);
      }
      revalidatePath("/tasks");
      revalidatePath("/timeline");
    },
    formPayload(formData),
    { type: "task", id: String(formData.get("id") ?? "") || undefined },
  );
}

export async function archiveTask(taskId: string) {
  return withAudit(
    "catalog.archive_task",
    async () => {
      const supabase = await assertWrite();
      const { error } = await supabase
        .from("tasks")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", taskId);
      if (error) throw new Error(error.message);
      revalidatePath("/tasks");
      revalidatePath("/timeline");
    },
    { taskId },
    { type: "task", id: taskId },
  );
}
