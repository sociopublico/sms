"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addWeeks, mondayOf, toISODate } from "@/lib/dates";
import { formPayload, withAudit } from "@/lib/audit";
import { exposeAction } from "@/lib/action-error";
import { downloadSpreadsheetXlsx, parseFichaWorkbook, spreadsheetIdFromUrl } from "@/lib/ficha-sheet";
import { currentGoogleAccessToken } from "@/lib/google-token";
import { applyFichaImport } from "@/lib/import-project-ficha";
import { projectHasHoursLink, syncConfirmedProjectHours } from "@/lib/project-hours-rows";
import { projectPath } from "@/lib/project-path";
import { parseOptionalHttpUrl } from "@/lib/urls";
import { syncFileRetentionTimelineMarker } from "@/lib/file-retention-sync";
import type { FileRetentionResolution } from "@/lib/file-retention";

const INTERNAL_CLIENT_NAME = "Interno";

async function assertProjectEditor() {
  const session = await requireSession();
  if (!session.canEditProjects) throw new Error("No tenés permiso para editar.");
  return createClient();
}

async function assertProjectCreator() {
  const session = await requireSession();
  if (!session.canCreateProjects) throw new Error("No tenés permiso para crear proyectos.");
  return createClient();
}

type DbClient = Awaited<ReturnType<typeof createClient>>;

async function findOrCreateClient(supabase: DbClient, name: string) {
  const { data: existing } = await supabase.from("clients").select("id").eq("name", name).maybeSingle();
  if (existing) return existing.id;
  const { data, error } = await supabase.from("clients").insert({ name }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

function parseProjectKind(formData: FormData) {
  const kind = String(formData.get("kind") ?? "");
  if (kind !== "client" && kind !== "internal") throw new Error("El tipo de proyecto es obligatorio.");
  return kind;
}

function parseOptionalText(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();
  return value || null;
}

function parseOptionalDate(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();
  return value || null;
}

function parseBillingPoint(formData: FormData) {
  const value = String(formData.get("billing_point") ?? "").trim();
  if (!value) return null;
  if (value !== "spuy" && value !== "spar") throw new Error("El punto de cobro es inválido.");
  return value;
}

async function resolveClientId(supabase: DbClient, formData: FormData, kind: string) {
  if (kind === "internal") return findOrCreateClient(supabase, INTERNAL_CLIENT_NAME);
  const clientId = String(formData.get("client_id") ?? "");
  const newName = String(formData.get("new_client_name") ?? "").trim();
  if (clientId && clientId !== "__new__") return clientId;
  if (!newName) throw new Error("El cliente es obligatorio.");
  return findOrCreateClient(supabase, newName);
}

export async function createProject(formData: FormData) {
  return withAudit(
    "projects.create",
    async () => {
      const supabase = await assertProjectCreator();
      const kind = parseProjectKind(formData);
      const fichaUrl = parseOptionalText(formData, "ficha_url");
      const projectName = parseOptionalText(formData, "name");
      const status = String(formData.get("status") ?? "en_curso");
      const code = String(formData.get("code") ?? "").trim();
      if (!code) throw new Error("El ID de contrato es obligatorio.");
      const contractSignedOn = parseOptionalDate(formData, "contract_signed_on");
      const clientId = await resolveClientId(supabase, formData, kind);

      const endOn = parseOptionalDate(formData, "end_on");
      const actualEndOn =
        parseOptionalDate(formData, "actual_end_on") ?? endOn;
      const confirmed = String(formData.get("confirmed") ?? "") === "1";
      const { data: project, error } = await supabase
        .from("projects")
        .insert({
          name: projectName,
          code,
          client_id: clientId,
          ficha_url: fichaUrl,
          kind,
          status,
          partner: parseOptionalText(formData, "partner"),
          contract_signed_on: contractSignedOn,
          proposal_url: parseOptionalHttpUrl(String(formData.get("proposal_url") ?? ""), "El link a la propuesta"),
          drive_folder_url: parseOptionalHttpUrl(
            String(formData.get("drive_folder_url") ?? ""),
            "El link de la carpeta general",
          ),
          planned_duration: parseOptionalText(formData, "planned_duration"),
          kickoff_on: parseOptionalDate(formData, "kickoff_on"),
          end_on: endOn,
          actual_end_on: actualEndOn,
          payment_schedule: parseOptionalText(formData, "payment_schedule"),
          billing_point: parseBillingPoint(formData),
          comments: parseOptionalText(formData, "comments"),
          confirmed_at: confirmed ? new Date().toISOString() : null,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      if (confirmed) await syncConfirmedProjectHours(supabase, project.id);

      await syncFileRetentionTimelineMarker(supabase, project.id, actualEndOn, null);

      revalidatePath("/proyectos");
      revalidatePath("/timeline");
      revalidatePath("/editor");
      revalidatePath("/staff");
      revalidatePath("/horas");
      redirect(projectPath({ id: project.id, code }));
    },
    formPayload(formData),
  );
}

export async function createWorkstream(formData: FormData) {
  return withAudit(
    "workstreams.create",
    async () => {
      const supabase = await assertProjectEditor();
      const projectId = String(formData.get("project_id") ?? "").trim();
      const name = String(formData.get("workstream_name") ?? "").trim();
      const status = String(formData.get("status") ?? "en_curso");
      if (!projectId) throw new Error("El proyecto es obligatorio.");
      if (!name) throw new Error("El workstream es obligatorio.");

      const payload: Record<string, unknown> = {
        project_id: projectId,
        name,
        status,
      };
      if (status === "mantenimiento") {
        const start = mondayOf(new Date());
        payload.start_on = toISODate(start);
        payload.end_on = toISODate(addWeeks(start, 52));
      }

      const { data: ws, error } = await supabase.from("workstreams").insert(payload).select("id").single();
      if (error) throw new Error(error.message);

      const { data: project } = await supabase
        .from("projects")
        .select("actual_end_on, file_retention_resolution")
        .eq("id", projectId)
        .maybeSingle();
      await syncFileRetentionTimelineMarker(
        supabase,
        projectId,
        project?.actual_end_on ?? null,
        (project?.file_retention_resolution as FileRetentionResolution | null) ?? null,
      );

      revalidatePath("/proyectos");
      revalidatePath(`/proyectos/${projectId}`);
      revalidatePath("/proyectos/[id]", "page");
      revalidatePath("/timeline");
      redirect(`/workstreams/${ws.id}`);
    },
    formPayload(formData),
    { type: "project", id: String(formData.get("project_id") ?? "") || undefined },
  );
}

export async function updateProject(formData: FormData) {
  return withAudit(
    "projects.update",
    async () => {
      const supabase = await assertProjectEditor();
      const id = String(formData.get("id") ?? "");
      const kind = parseProjectKind(formData);
      const clientId = await resolveClientId(supabase, formData, kind);
      const endOn = parseOptionalDate(formData, "end_on");
      const actualEndOn =
        parseOptionalDate(formData, "actual_end_on") ?? endOn;
      const projectName = parseOptionalText(formData, "name");
      const code = String(formData.get("code") ?? "").trim();
      if (!code) throw new Error("El ID de contrato es obligatorio.");
      const contractSignedOn = parseOptionalDate(formData, "contract_signed_on");
      const { data: before } = await supabase
        .from("projects")
        .select("file_retention_resolution")
        .eq("id", id)
        .maybeSingle();
      const { error } = await supabase
        .from("projects")
        .update({
          name: projectName,
          client_id: clientId,
          code,
          ficha_url: parseOptionalText(formData, "ficha_url"),
          partner: parseOptionalText(formData, "partner"),
          contract_signed_on: contractSignedOn,
          proposal_url: parseOptionalHttpUrl(String(formData.get("proposal_url") ?? ""), "El link a la propuesta"),
          drive_folder_url: parseOptionalHttpUrl(
            String(formData.get("drive_folder_url") ?? ""),
            "El link de la carpeta general",
          ),
          planned_duration: parseOptionalText(formData, "planned_duration"),
          kickoff_on: parseOptionalDate(formData, "kickoff_on"),
          end_on: endOn,
          actual_end_on: actualEndOn,
          payment_schedule: parseOptionalText(formData, "payment_schedule"),
          billing_point: parseBillingPoint(formData),
          comments: parseOptionalText(formData, "comments"),
          kind,
          status: String(formData.get("status") ?? "en_curso"),
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
      await syncFileRetentionTimelineMarker(
        supabase,
        id,
        actualEndOn,
        (before?.file_retention_resolution as FileRetentionResolution | null) ?? null,
      );
      revalidatePath("/proyectos");
      revalidatePath(`/proyectos/${id}`);
      revalidatePath("/proyectos/[id]", "page");
      revalidatePath("/timeline");
      revalidatePath("/editor");
      revalidatePath("/staff");
      redirect(projectPath({ id, code }));
    },
    formPayload(formData),
    { type: "project", id: String(formData.get("id") ?? "") },
  );
}

export async function updateProjectStatus(id: string, status: string) {
  return withAudit(
    "projects.update_status",
    async () => {
      const supabase = await assertProjectEditor();
      const { error } = await supabase.from("projects").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      revalidatePath("/proyectos");
      revalidatePath(`/proyectos/${id}`);
      revalidatePath("/proyectos/[id]", "page");
    },
    { id, status },
    { type: "project", id },
  );
}

export async function updateWorkstreamStatus(id: string, status: string) {
  return withAudit(
    "workstreams.update_status",
    async () => {
      const supabase = await assertProjectEditor();
      const { error } = await supabase.from("workstreams").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      revalidatePath("/proyectos");
      revalidatePath("/timeline");
      revalidatePath(`/workstreams/${id}`);
    },
    { id, status },
    { type: "workstream", id },
  );
}

export async function updateWorkstream(formData: FormData) {
  return withAudit(
    "workstreams.update",
    async () => {
      const supabase = await assertProjectEditor();
      const id = String(formData.get("id") ?? "");
      const { error } = await supabase
        .from("workstreams")
        .update({
          name: String(formData.get("name") ?? "").trim(),
          status: String(formData.get("status") ?? "en_curso"),
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
      revalidatePath("/proyectos");
      revalidatePath("/timeline");
      revalidatePath(`/workstreams/${id}`);
    },
    formPayload(formData),
    { type: "workstream", id: String(formData.get("id") ?? "") },
  );
}

export async function addAssignment(formData: FormData) {
  return withAudit(
    "workstreams.add_assignment",
    async () => {
      const supabase = await assertProjectEditor();
      const workstreamId = String(formData.get("workstream_id") ?? "");
      const { error } = await supabase.from("assignments").insert({
        workstream_id: workstreamId,
        person_id: String(formData.get("person_id") ?? ""),
        role_id: String(formData.get("role_id") ?? ""),
      });
      if (error) throw new Error(error.message);
      const { data: workstream } = await supabase
        .from("workstreams")
        .select("project_id")
        .eq("id", workstreamId)
        .maybeSingle();
      if (workstream?.project_id) {
        await syncConfirmedProjectHours(supabase, workstream.project_id);
        revalidatePath("/horas");
      }
      revalidatePath(`/workstreams/${workstreamId}`);
      revalidatePath("/carga");
      revalidatePath("/timeline");
    },
    formPayload(formData),
    { type: "workstream", id: String(formData.get("workstream_id") ?? "") },
  );
}

export async function removeAssignment(assignmentId: string, workstreamId: string) {
  return withAudit(
    "workstreams.remove_assignment",
    async () => {
      const supabase = await assertProjectEditor();
      const { error } = await supabase.from("assignments").delete().eq("id", assignmentId);
      if (error) throw new Error(error.message);
      // Si el proyecto está confirmado, la fila de esta persona en la planilla de horas se conserva.
      revalidatePath(`/workstreams/${workstreamId}`);
      revalidatePath("/carga");
    },
    { assignmentId, workstreamId },
    { type: "assignment", id: assignmentId },
  );
}

export async function setWeekTasks(workstreamId: string, weekStart: string, taskIds: string[]) {
  return withAudit(
    "timeline.set_week_tasks",
    async () => {
      const supabase = await assertProjectEditor();
      const { data: existing } = await supabase
        .from("timeline_weeks")
        .select("id")
        .eq("workstream_id", workstreamId)
        .eq("week_start", weekStart)
        .maybeSingle();

      let weekId = existing?.id as string | undefined;
      if (!weekId) {
        const { data, error } = await supabase
          .from("timeline_weeks")
          .insert({ workstream_id: workstreamId, week_start: weekStart })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        weekId = data.id;
      }

      await supabase.from("timeline_week_tasks").delete().eq("timeline_week_id", weekId);
      if (taskIds.length) {
        const { error } = await supabase
          .from("timeline_week_tasks")
          .insert(taskIds.map((task_id) => ({ timeline_week_id: weekId, task_id })));
        if (error) throw new Error(error.message);
      }
    },
    { workstreamId, weekStart, taskIds },
    { type: "workstream", id: workstreamId },
  );
}

export async function confirmProject(projectId: string) {
  return exposeAction(() =>
    withAudit(
      "projects.confirm",
      async () => {
        const supabase = await assertProjectEditor();
        const { data: project, error: readError } = await supabase
          .from("projects")
          .select("id, confirmed_at")
          .eq("id", projectId)
          .maybeSingle();
        if (readError) throw new Error(readError.message);
        if (!project) throw new Error("No encontré el proyecto.");
        if (!project.confirmed_at) {
          const { error } = await supabase
            .from("projects")
            .update({ confirmed_at: new Date().toISOString() })
            .eq("id", projectId)
            .is("confirmed_at", null);
          if (error) throw new Error(error.message);
        }
        const alreadyLinked = await projectHasHoursLink(supabase, projectId);
        if (!alreadyLinked) await syncConfirmedProjectHours(supabase, projectId);
        revalidatePath(`/proyectos/${projectId}`);
        revalidatePath("/proyectos/[id]", "page");
        revalidatePath("/proyectos");
        revalidatePath("/horas");
      },
      { projectId },
      { type: "project", id: projectId },
    ),
  );
}

export async function importProjectFicha(projectId: string, fichaUrl: string) {
  return exposeAction(() =>
    withAudit(
      "projects.import_ficha",
      async () => {
        const supabase = await assertProjectEditor();
        const url = fichaUrl.trim();
        const fileId = spreadsheetIdFromUrl(url);
        if (!fileId) throw new Error("Esa URL no es de un spreadsheet de Google.");
        let token: string | null = null;
        try {
          token = await currentGoogleAccessToken();
        } catch {
          token = null;
        }
        const bytes = await downloadSpreadsheetXlsx(fileId, token);
        const summary = await applyFichaImport(supabase, projectId, url, parseFichaWorkbook(bytes));
        revalidatePath(`/proyectos/${projectId}`);
        revalidatePath("/proyectos/[id]", "page");
        revalidatePath("/proyectos");
        revalidatePath("/timeline");
        revalidatePath("/horas");
        return { summary };
      },
      { projectId, fichaUrl },
      { type: "project", id: projectId },
    ),
  );
}

export async function addProjectContact(formData: FormData) {
  return withAudit(
    "projects.add_contact",
    async () => {
      const supabase = await assertProjectEditor();
      const projectId = String(formData.get("project_id") ?? "");
      const name = String(formData.get("name") ?? "").trim();
      if (!projectId) throw new Error("Falta el proyecto.");
      if (!name) throw new Error("El nombre del contacto es obligatorio.");
      const { error } = await supabase.from("project_contacts").insert({
        project_id: projectId,
        name,
        contact_type: parseOptionalText(formData, "contact_type"),
        job_title: parseOptionalText(formData, "job_title"),
        email: parseOptionalText(formData, "email"),
        phone: parseOptionalText(formData, "phone"),
        comment: parseOptionalText(formData, "comment"),
      });
      if (error) throw new Error(error.message);
      revalidatePath(`/proyectos/${projectId}`);
      revalidatePath("/proyectos/[id]", "page");
    },
    formPayload(formData),
    { type: "project", id: String(formData.get("project_id") ?? "") },
  );
}

export async function removeProjectContact(formData: FormData) {
  return withAudit(
    "projects.remove_contact",
    async () => {
      const supabase = await assertProjectEditor();
      const projectId = String(formData.get("project_id") ?? "");
      const contactId = String(formData.get("contact_id") ?? "");
      if (!contactId) throw new Error("Falta el contacto.");
      const { error } = await supabase.from("project_contacts").delete().eq("id", contactId);
      if (error) throw new Error(error.message);
      revalidatePath(`/proyectos/${projectId}`);
      revalidatePath("/proyectos/[id]", "page");
    },
    formPayload(formData),
    { type: "project", id: String(formData.get("project_id") ?? "") },
  );
}
