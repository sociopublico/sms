import type { createClient } from "@/lib/supabase/server";
import { normalizeAlias } from "@/lib/hours-sheet";

type Db = Awaited<ReturnType<typeof createClient>>;

function clientNameOf(value: { name: string } | { name: string }[] | null) {
  if (Array.isArray(value)) return value[0]?.name?.trim() ?? "";
  return value?.name?.trim() ?? "";
}

/**
 * Si el proyecto está confirmado, asegura la fila del proyecto en la planilla de horas
 * y una fila por persona asignada. No borra filas si alguien deja el equipo.
 */
export async function syncConfirmedProjectHours(supabase: Db, projectId: string) {
  const { data: project, error } = await supabase
    .from("projects")
    .select("id, name, code, confirmed_at, clients(name)")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!project?.confirmed_at) return;

  const clientName = clientNameOf(project.clients as { name: string } | { name: string }[] | null);
  const projectLabel = project.name?.trim() || project.code;

  const { data: existingStatus, error: statusReadError } = await supabase
    .from("hours_project_statuses")
    .select("raw_project_label")
    .eq("raw_client_label", clientName)
    .eq("raw_project_label", projectLabel)
    .maybeSingle();
  if (statusReadError) throw new Error(statusReadError.message);
  if (!existingStatus) {
    const { error: statusError } = await supabase.from("hours_project_statuses").insert({
      raw_client_label: clientName,
      raw_project_label: projectLabel,
      status: "Confirmado",
    });
    if (statusError) throw new Error(statusError.message);
  }

  const { data: workstreams, error: wsError } = await supabase
    .from("workstreams")
    .select("assignments(person_id)")
    .eq("project_id", projectId);
  if (wsError) throw new Error(wsError.message);

  const personIds = new Set<string>();
  for (const workstream of workstreams ?? []) {
    for (const assignment of workstream.assignments ?? []) {
      if (assignment.person_id) personIds.add(assignment.person_id);
    }
  }

  for (const personId of personIds) {
    const { data: existing, error: budgetReadError } = await supabase
      .from("person_project_budgets")
      .select("id, project_id")
      .eq("person_id", personId)
      .eq("raw_client_label", clientName)
      .eq("raw_project_label", projectLabel)
      .maybeSingle();
    if (budgetReadError) throw new Error(budgetReadError.message);
    if (existing) {
      if (!existing.project_id) {
        const { error: linkError } = await supabase
          .from("person_project_budgets")
          .update({ project_id: projectId })
          .eq("id", existing.id);
        if (linkError) throw new Error(linkError.message);
      }
      continue;
    }
    const { error: insertError } = await supabase.from("person_project_budgets").insert({
      person_id: personId,
      raw_client_label: clientName,
      raw_project_label: projectLabel,
      project_id: projectId,
      estimated_hours: 0,
      added_manually: true,
    });
    if (insertError) throw new Error(insertError.message);
  }

  const aliasNormalized = normalizeAlias(projectLabel);
  if (!aliasNormalized) return;
  const { data: aliasRow, error: aliasReadError } = await supabase
    .from("project_aliases")
    .select("id, project_id")
    .eq("alias_normalized", aliasNormalized)
    .maybeSingle();
  if (aliasReadError) throw new Error(aliasReadError.message);
  if (!aliasRow) {
    const { error: aliasError } = await supabase.from("project_aliases").insert({
      alias: projectLabel,
      alias_normalized: aliasNormalized,
      client_hint: clientName || null,
      project_id: projectId,
    });
    if (aliasError) throw new Error(aliasError.message);
  } else if (!aliasRow.project_id) {
    const { error: aliasError } = await supabase
      .from("project_aliases")
      .update({ project_id: projectId, client_hint: clientName || null })
      .eq("id", aliasRow.id);
    if (aliasError) throw new Error(aliasError.message);
  }
}
