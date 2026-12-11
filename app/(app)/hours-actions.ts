"use server";

import { revalidatePath } from "next/cache";
import { err } from "@/lib/i18n/server";
import { describeError, exposeAction } from "@/lib/action-error-server";
import { requirePeopleEditor } from "@/lib/auth";
import { withAudit } from "@/lib/audit";
import {
  downloadDriveFileText,
  refreshGoogleAccessToken,
} from "@/lib/drive";
import { DRIVE_ROOT_FOLDER_ID } from "@/lib/drive-constants";
import {
  redirectMapFromRows,
  resolveHoursLabel,
  tallyLoadedProjects,
} from "@/lib/hours-redirects";
import { normalizeAlias } from "@/lib/hours-sheet";
import { hoursStatusStored, preferHoursStatus } from "@/lib/hours-status";
import { createClient } from "@/lib/supabase/server";
import { parseTogglDetailedToMonthly, projectAliasKey } from "@/lib/toggl-import";

async function getUsableAccessToken() {
  const session = await requirePeopleEditor();
  const supabase = await createClient();
  const { data: connection, error } = await supabase
    .from("drive_connections")
    .select("id, refresh_token, access_token, access_token_expires_at, root_folder_id")
    .eq("provider", "google")
    .eq("connected_by", session.id)
    .maybeSingle();
  if (error) throw new Error(await describeError(error));
  if (!connection) throw new Error(await err("googleNotConnected"));

  const stillValid =
    connection.access_token &&
    connection.access_token_expires_at &&
    new Date(connection.access_token_expires_at).getTime() > Date.now() + 60_000;

  if (stillValid && connection.access_token) {
    return {
      accessToken: connection.access_token,
      folderId: connection.root_folder_id || DRIVE_ROOT_FOLDER_ID,
      supabase,
    };
  }

  const refreshed = await refreshGoogleAccessToken(connection.refresh_token);
  const { error: updateError } = await supabase
    .from("drive_connections")
    .update({
      access_token: refreshed.accessToken,
      access_token_expires_at: refreshed.expiresAt.toISOString(),
    })
    .eq("id", connection.id);
  if (updateError) throw new Error(await describeError(updateError));

  return {
    accessToken: refreshed.accessToken,
    folderId: connection.root_folder_id || DRIVE_ROOT_FOLDER_ID,
    supabase,
  };
}

async function resolveProjectIdMap(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("project_aliases").select("alias_normalized, project_id");
  const map = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.project_id) map.set(row.alias_normalized, row.project_id);
  }
  return map;
}

function lookupProjectId(
  map: Map<string, string>,
  rawClient: string,
  rawProject: string,
): string | null {
  return (
    map.get(projectAliasKey(rawClient, rawProject)) ??
    map.get(normalizeAlias(rawProject)) ??
    null
  );
}

export type LoadDriveFileResult = {
  fileName: string;
  entriesUpserted: number;
  skippedRows: number;
  knownProjects: number;
  unknownProjects: string[];
  warning?: string;
};

async function loadRedirectMap(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase
    .from("hours_label_redirects")
    .select("source_normalized, target_client_label, target_project_label");
  if (error) throw new Error(await describeError(error));
  return redirectMapFromRows(data ?? []);
}

export async function loadDriveHoursFile(fileRowId: string) {
  return exposeAction(() => withAudit(
    "hours.load_drive_file",
    async () => {
      const { accessToken, supabase } = await getUsableAccessToken();
      const { data: fileRow, error } = await supabase
        .from("drive_hours_files")
        .select("id, drive_file_id, file_name, mime_type, person_id, inferred_month, status")
        .eq("id", fileRowId)
        .maybeSingle();
      if (error) throw new Error(await describeError(error));
      if (!fileRow) throw new Error(await err("fileNotFound"));
      if (!fileRow.person_id) throw new Error(await err("fileNoPerson"));

      try {
        const text = await downloadDriveFileText(accessToken, {
          id: fileRow.drive_file_id,
          name: fileRow.file_name,
          mimeType: fileRow.mime_type ?? "text/csv",
        });
        const parsed = parseTogglDetailedToMonthly(text, fileRow.inferred_month, {
          empty: await err("csvEmpty"),
          notDetailed: await err("csvNotDetailed"),
        });
        if (parsed.warning && parsed.aggregates.length === 0) {
          await supabase
            .from("drive_hours_files")
            .update({
              status: "error",
              error_message: parsed.warning,
              synced_at: null,
            })
            .eq("id", fileRow.id);
          throw new Error(parsed.warning);
        }

        const [projectMap, redirects] = await Promise.all([
          resolveProjectIdMap(supabase),
          loadRedirectMap(supabase),
        ]);
        const folded = new Map<
          string,
          {
            raw_client_label: string;
            raw_project_label: string;
            project_id: string | null;
            month_start: string;
            hours: number;
          }
        >();
        const classified: { name: string; known: boolean }[] = [];
        for (const agg of parsed.aggregates) {
          const target = resolveHoursLabel(agg.rawClientLabel, agg.rawProjectLabel, redirects);
          const projectId = lookupProjectId(projectMap, target.client, target.project);
          classified.push({
            name: agg.rawProjectLabel || agg.rawClientLabel,
            known: Boolean(projectId),
          });
          const key = `${target.client}\0${target.project}\0${agg.monthStart}`;
          const prev = folded.get(key);
          if (prev) {
            prev.hours = Math.round((prev.hours + agg.hours) * 100) / 100;
            prev.project_id = prev.project_id ?? projectId;
          } else {
            folded.set(key, {
              raw_client_label: target.client,
              raw_project_label: target.project,
              project_id: projectId,
              month_start: agg.monthStart,
              hours: agg.hours,
            });
          }
        }
        const tally = tallyLoadedProjects(classified);
        const rows = [...folded.values()].map((row) => ({
          person_id: fileRow.person_id!,
          raw_client_label: row.raw_client_label,
          raw_project_label: row.raw_project_label,
          project_id: row.project_id,
          month_start: row.month_start,
          hours: row.hours,
          source: "drive_csv" as const,
          source_ref: fileRow.drive_file_id,
        }));

        const size = 200;
        for (let i = 0; i < rows.length; i += size) {
          const slice = rows.slice(i, i + size);
          const { error: upsertError } = await supabase.from("time_entries").upsert(slice, {
            onConflict: "person_id,raw_client_label,raw_project_label,month_start,source",
          });
          if (upsertError) throw new Error(await describeError(upsertError));
        }

        await supabase
          .from("drive_hours_files")
          .update({
            status: "synced",
            synced_at: new Date().toISOString(),
            error_message: parsed.warning ?? null,
          })
          .eq("id", fileRow.id);

        revalidatePath("/hours");
        revalidatePath("/hours/sync");
        return {
          fileName: fileRow.file_name,
          entriesUpserted: rows.length,
          skippedRows: parsed.skippedRows,
          knownProjects: tally.known,
          unknownProjects: tally.unknown,
          warning: parsed.warning,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Error al cargar";
        await supabase
          .from("drive_hours_files")
          .update({ status: "error", error_message: message, synced_at: null })
          .eq("id", fileRow.id);
        throw err;
      }
    },
    { fileRowId },
    { type: "drive_hours_file", id: fileRowId },
  ));
}

export async function markDriveHoursFileSkipped(fileRowId: string) {
  return exposeAction(() => withAudit(
    "hours.skip_drive_file",
    async () => {
      await requirePeopleEditor();
      const supabase = await createClient();
      const { error } = await supabase
        .from("drive_hours_files")
        .update({
          status: "skipped",
          synced_at: new Date().toISOString(),
          error_message: null,
        })
        .eq("id", fileRowId);
      if (error) throw new Error(await describeError(error));
      revalidatePath("/hours/sync");
    },
    { fileRowId },
    { type: "drive_hours_file", id: fileRowId },
  ));
}

export async function linkProjectAlias(formData: FormData) {
  return exposeAction(() => withAudit(
    "hours.link_project_alias",
    async () => {
      await requirePeopleEditor();
      const supabase = await createClient();

      const projectId = String(formData.get("project_id") ?? "");
      const rawClientLabel = String(formData.get("raw_client_label") ?? "").trim();
      const rawProjectLabel = String(formData.get("raw_project_label") ?? "").trim();
      const aliasText = String(formData.get("alias") ?? "").trim() || rawProjectLabel;
      if (!projectId) throw new Error(await err("projectMissing"));
      if (!aliasText) throw new Error(await err("aliasMissing"));

      const aliasNormalized = normalizeAlias(aliasText);
      const clientHint = rawClientLabel || null;

      const { error: aliasError } = await supabase.from("project_aliases").upsert(
        {
          alias: aliasText,
          alias_normalized: aliasNormalized,
          client_hint: clientHint,
          project_id: projectId,
        },
        { onConflict: "alias_normalized" },
      );
      if (aliasError) throw new Error(await describeError(aliasError));

      // También alias compuesto cliente+proyecto si hay cliente
      if (rawClientLabel && rawProjectLabel) {
        const compound = projectAliasKey(rawClientLabel, rawProjectLabel);
        await supabase.from("project_aliases").upsert(
          {
            alias: `${rawClientLabel} · ${rawProjectLabel}`,
            alias_normalized: compound,
            client_hint: rawClientLabel,
            project_id: projectId,
          },
          { onConflict: "alias_normalized" },
        );
      }

      const { error: confirmError } = await supabase
        .from("projects")
        .update({ confirmed_at: new Date().toISOString() })
        .eq("id", projectId)
        .is("confirmed_at", null);
      if (confirmError) throw new Error(await describeError(confirmError));

      if (rawProjectLabel) {
        await supabase
          .from("time_entries")
          .update({ project_id: projectId })
          .eq("raw_project_label", rawProjectLabel)
          .is("project_id", null);
        if (rawClientLabel) {
          await supabase
            .from("time_entries")
            .update({ project_id: projectId })
            .eq("raw_project_label", rawProjectLabel)
            .eq("raw_client_label", rawClientLabel);
        }
        await supabase
          .from("person_project_budgets")
          .update({ project_id: projectId })
          .eq("raw_project_label", rawProjectLabel)
          .is("project_id", null);
        if (rawClientLabel) {
          await supabase
            .from("person_project_budgets")
            .update({ project_id: projectId })
            .eq("raw_project_label", rawProjectLabel)
            .eq("raw_client_label", rawClientLabel);
        }
      }

      revalidatePath(`/projects/${projectId}`);
      revalidatePath("/projects/[id]", "page");
      revalidatePath("/projects");
      revalidatePath("/hours");
    },
    formDataToPayload(formData),
    { type: "project", id: String(formData.get("project_id") ?? "") },
  ));
}

export async function unlinkProjectAlias(formData: FormData) {
  return exposeAction(() => withAudit(
    "hours.unlink_project_alias",
    async () => {
      await requirePeopleEditor();
      const supabase = await createClient();
      const aliasId = String(formData.get("alias_id") ?? "");
      const projectId = String(formData.get("project_id") ?? "");
      if (!aliasId) throw new Error(await err("aliasMissing"));
      const { error } = await supabase.from("project_aliases").delete().eq("id", aliasId);
      if (error) throw new Error(await describeError(error));
      revalidatePath(`/projects/${projectId}`);
      revalidatePath("/projects/[id]", "page");
      revalidatePath("/hours");
    },
    formDataToPayload(formData),
    { type: "project_alias", id: String(formData.get("alias_id") ?? "") },
  ));
}

function formDataToPayload(formData: FormData) {
  const out: Record<string, string> = {};
  for (const key of formData.keys()) out[key] = String(formData.get(key) ?? "");
  return out;
}

export async function updatePersonProjectBudget(input: {
  personId: string;
  rawClientLabel: string;
  rawProjectLabel: string;
  projectId: string | null;
  estimatedHours: number;
}) {
  return exposeAction(() => withAudit(
    "hours.update_budget",
    async () => {
      await requirePeopleEditor();
      if (input.estimatedHours < 0) throw new Error(await err("proyNegative"));
      const supabase = await createClient();
      const { error } = await supabase.from("person_project_budgets").upsert(
        {
          person_id: input.personId,
          raw_client_label: input.rawClientLabel,
          raw_project_label: input.rawProjectLabel,
          project_id: input.projectId,
          estimated_hours: Math.round(input.estimatedHours * 100) / 100,
        },
        { onConflict: "person_id,raw_client_label,raw_project_label" },
      );
      if (error) throw new Error(await describeError(error));
      revalidatePath("/hours");
    },
    {
      personId: input.personId,
      project: input.rawProjectLabel,
      hours: input.estimatedHours,
    },
    { type: "person_project_budget", id: input.personId },
  ));
}

export async function updatePersonMonthHours(input: {
  personId: string;
  rawClientLabel: string;
  rawProjectLabel: string;
  projectId: string | null;
  monthStart: string;
  hours: number;
}) {
  return exposeAction(() => withAudit(
    "hours.update_month",
    async () => {
      await requirePeopleEditor();
      if (input.hours < 0) throw new Error(await err("hoursNegative"));
      const supabase = await createClient();

      // Una sola fuente de verdad manual para ese mes/persona/proyecto.
      await supabase
        .from("time_entries")
        .delete()
        .eq("person_id", input.personId)
        .eq("raw_client_label", input.rawClientLabel)
        .eq("raw_project_label", input.rawProjectLabel)
        .eq("month_start", input.monthStart);

      if (input.hours > 0) {
        const { error } = await supabase.from("time_entries").insert({
          person_id: input.personId,
          raw_client_label: input.rawClientLabel,
          raw_project_label: input.rawProjectLabel,
          project_id: input.projectId,
          month_start: input.monthStart,
          hours: Math.round(input.hours * 100) / 100,
          source: "manual",
          source_ref: "ui",
        });
        if (error) throw new Error(await describeError(error));
      }

      revalidatePath("/hours");
    },
    {
      personId: input.personId,
      project: input.rawProjectLabel,
      month: input.monthStart,
      hours: input.hours,
    },
    { type: "time_entry", id: input.personId },
  ));
}

export async function addPersonToHoursProject(input: {
  personId: string;
  rawClientLabel: string;
  rawProjectLabel: string;
  projectId: string | null;
}) {
  return exposeAction(() => withAudit(
    "hours.add_person",
    async () => {
      await requirePeopleEditor();
      if (!input.personId) throw new Error(await err("personMissing"));
      if (!input.rawProjectLabel.trim()) throw new Error(await err("projectMissing"));
      const supabase = await createClient();

      const { data: existing, error: readError } = await supabase
        .from("person_project_budgets")
        .select("id")
        .eq("person_id", input.personId)
        .eq("raw_client_label", input.rawClientLabel)
        .eq("raw_project_label", input.rawProjectLabel)
        .maybeSingle();
      if (readError) throw new Error(await describeError(readError));

      if (existing) {
        const { error } = await supabase
          .from("person_project_budgets")
          .update({ added_manually: true })
          .eq("id", existing.id);
        if (error) throw new Error(await describeError(error));
      } else {
        const { error } = await supabase.from("person_project_budgets").insert({
          person_id: input.personId,
          raw_client_label: input.rawClientLabel,
          raw_project_label: input.rawProjectLabel,
          project_id: input.projectId,
          estimated_hours: 0,
          added_manually: true,
        });
        if (error) throw new Error(await describeError(error));
      }

      revalidatePath("/hours");
    },
    {
      personId: input.personId,
      client: input.rawClientLabel,
      project: input.rawProjectLabel,
    },
    { type: "person_project_budget", id: input.personId },
  ));
}

export async function removePersonFromHoursProject(input: {
  personId: string;
  rawClientLabel: string;
  rawProjectLabel: string;
  projectId: string | null;
}) {
  return exposeAction(() => withAudit(
    "hours.remove_person",
    async () => {
      await requirePeopleEditor();
      if (!input.personId) throw new Error(await err("personMissing"));
      if (!input.rawProjectLabel.trim()) throw new Error(await err("projectMissing"));
      const supabase = await createClient();

      const { error: entriesError } = await supabase
        .from("time_entries")
        .delete()
        .eq("person_id", input.personId)
        .eq("raw_client_label", input.rawClientLabel)
        .eq("raw_project_label", input.rawProjectLabel);
      if (entriesError) throw new Error(await describeError(entriesError));

      const { error: budgetError } = await supabase
        .from("person_project_budgets")
        .delete()
        .eq("person_id", input.personId)
        .eq("raw_client_label", input.rawClientLabel)
        .eq("raw_project_label", input.rawProjectLabel);
      if (budgetError) throw new Error(await describeError(budgetError));

      revalidatePath("/hours");
      if (input.projectId) revalidatePath(`/projects/${input.projectId}`);
    },
    {
      personId: input.personId,
      client: input.rawClientLabel,
      project: input.rawProjectLabel,
    },
    { type: "person_project_budget", id: input.personId },
  ));
}

export async function updateHoursProjectStatus(input: {
  rawClientLabel: string;
  rawProjectLabel: string;
  status: string;
}) {
  return exposeAction(() => withAudit(
    "hours.update_status",
    async () => {
      await requirePeopleEditor();
      if (!input.rawProjectLabel.trim()) throw new Error(await err("projectMissing"));
      const raw = input.status.trim().toLowerCase();
      if (raw && !["activo", "terminado", "sin", "sin estado", "estado", "status", "----"].includes(raw)) {
        throw new Error(await err("statusInvalid"));
      }
      const status = hoursStatusStored(input.status);
      const supabase = await createClient();
      const { error } = await supabase.from("hours_project_statuses").upsert(
        {
          raw_client_label: input.rawClientLabel,
          raw_project_label: input.rawProjectLabel,
          status,
        },
        { onConflict: "raw_client_label,raw_project_label" },
      );
      if (error) throw new Error(await describeError(error));
      revalidatePath("/hours");
    },
    {
      client: input.rawClientLabel,
      project: input.rawProjectLabel,
      status: status || "Sin estado",
    },
    { type: "hours_project", id: input.rawProjectLabel },
  ));
}

export async function mergeHoursProjects(input: {
  sourceClient: string;
  sourceProject: string;
  targetClient: string;
  targetProject: string;
}) {
  return exposeAction(() => withAudit(
    "hours.merge_projects",
    async () => {
      await requirePeopleEditor();
      if (!input.sourceProject.trim() || !input.targetProject.trim()) {
        throw new Error(await err("projectMissing"));
      }
      const sameProject =
        "El proyecto elegido ya es el mismo: coincide el nombre o un alias lo lleva al de origen.";
      if (
        input.sourceClient === input.targetClient &&
        input.sourceProject === input.targetProject
      ) {
        throw new Error(sameProject);
      }
      const supabase = await createClient();
      const redirects = await loadRedirectMap(supabase);
      const source = resolveHoursLabel(input.sourceClient, input.sourceProject, redirects);
      const target = resolveHoursLabel(input.targetClient, input.targetProject, redirects);
      if (source.client === target.client && source.project === target.project) {
        throw new Error(sameProject);
      }
      const [sourceStatus, targetStatus] = await Promise.all([
        supabase
          .from("hours_project_statuses")
          .select("status")
          .eq("raw_client_label", input.sourceClient)
          .eq("raw_project_label", input.sourceProject)
          .maybeSingle(),
        supabase
          .from("hours_project_statuses")
          .select("status")
          .eq("raw_client_label", input.targetClient)
          .eq("raw_project_label", input.targetProject)
          .maybeSingle(),
      ]);
      if (sourceStatus.error) throw new Error(await describeError(sourceStatus.error));
      if (targetStatus.error) throw new Error(await describeError(targetStatus.error));
      const status = preferHoursStatus(targetStatus.data?.status ?? "", sourceStatus.data?.status ?? "");
      const { error } = await supabase.rpc("merge_hours_projects", {
        p_source_client: input.sourceClient,
        p_source_project: input.sourceProject,
        p_target_client: input.targetClient,
        p_target_project: input.targetProject,
      });
      if (error) {
        const message = await describeError(error);
        if (message.startsWith("Elegí otro proyecto")) throw new Error(sameProject);
        throw new Error(message);
      }
      const { error: statusError } = await supabase.from("hours_project_statuses").upsert(
        {
          raw_client_label: input.targetClient,
          raw_project_label: input.targetProject,
          status,
        },
        { onConflict: "raw_client_label,raw_project_label" },
      );
      if (statusError) throw new Error(await describeError(statusError));
      revalidatePath("/hours");
      revalidatePath("/hours/sync");
      revalidatePath("/projects", "layout");
    },
    {
      sourceClient: input.sourceClient,
      sourceProject: input.sourceProject,
      targetClient: input.targetClient,
      targetProject: input.targetProject,
    },
    { type: "hours_project", id: input.targetProject },
  ));
}
