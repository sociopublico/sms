import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Si el proyecto está confirmado, asegura la fila del proyecto en la planilla de horas
 * y una fila por persona asignada. No borra filas si alguien deja el equipo.
 * La escritura corre en un RPC privilegiado: el PM no tiene escritura general de horas.
 */
export async function projectHasHoursLink(supabase: Db, projectId: string) {
  const [aliases, budgets, entries] = await Promise.all([
    supabase.from("project_aliases").select("id").eq("project_id", projectId).limit(1),
    supabase.from("person_project_budgets").select("person_id").eq("project_id", projectId).limit(1),
    supabase.from("time_entries").select("person_id").eq("project_id", projectId).limit(1),
  ]);
  if (aliases.error) throw new Error(aliases.error.message);
  if (budgets.error) throw new Error(budgets.error.message);
  if (entries.error) throw new Error(entries.error.message);
  return Boolean(aliases.data?.length || budgets.data?.length || entries.data?.length);
}

export async function syncConfirmedProjectHours(supabase: Db, projectId: string) {
  const { error } = await supabase.rpc("sync_confirmed_project_hours", {
    p_project_id: projectId,
  });
  if (error) throw new Error(error.message);
}
