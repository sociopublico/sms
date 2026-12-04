import { createClient } from "@/lib/supabase/client";

export type WeekTask = { id: string; name: string; color: string; roleIds: string[] };

type RawRole = { role_id?: string | null };
type RawTask = {
  id?: string;
  name?: string;
  color?: string;
  task_roles?: RawRole[] | null;
};

export function readWeekTask(value: unknown): WeekTask | null {
  const row = (Array.isArray(value) ? value[0] : value) as RawTask | null;
  if (!row?.id || !row.name) return null;
  return {
    id: row.id,
    name: row.name,
    color: row.color || "#64748b",
    roleIds: (row.task_roles ?? []).map((role) => role.role_id).filter((id): id is string => Boolean(id)),
  };
}

export async function fetchTasksByWeek(weeks: string[]) {
  const map: Record<string, Record<string, WeekTask[]>> = {};
  if (!weeks.length) return map;

  const supabase = createClient();
  const { data, error } = await supabase
    .from("timeline_weeks")
    .select("workstream_id, week_start, timeline_week_tasks(tasks(id, name, color, task_roles(role_id)))")
    .in("week_start", weeks);
  if (error) throw new Error(error.message);

  for (const row of data ?? []) {
    const tasks = ((row.timeline_week_tasks ?? []) as { tasks: unknown }[])
      .map((item) => readWeekTask(item.tasks))
      .filter((task): task is WeekTask => Boolean(task));
    const workstreamId = String(row.workstream_id);
    const week = String(row.week_start).slice(0, 10);
    map[workstreamId] ??= {};
    map[workstreamId][week] = tasks;
  }
  return map;
}

export function mergeWeekMaps(
  base: Record<string, Record<string, WeekTask[]>>,
  extra: Record<string, Record<string, WeekTask[]>>,
) {
  const next: Record<string, Record<string, WeekTask[]>> = { ...base };
  for (const [workstreamId, byWeek] of Object.entries(extra)) {
    next[workstreamId] = { ...next[workstreamId], ...byWeek };
  }
  return next;
}
