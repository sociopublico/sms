import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Si el proyecto está confirmado, asegura la fila del proyecto en la planilla de horas
 * y una fila por persona asignada. No borra filas si alguien deja el equipo.
 * La escritura corre en un RPC privilegiado: el PM no tiene escritura general de horas.
 */
export async function syncConfirmedProjectHours(supabase: Db, projectId: string) {
  const { error } = await supabase.rpc("sync_confirmed_project_hours", {
    p_project_id: projectId,
  });
  if (error) throw new Error(error.message);
}
