import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  addWeeks,
  mondayOf,
  TIMELINE_VISIBLE_WEEKS,
  TIMELINE_WEEK_BUFFER,
  toISODate,
  weekRange,
} from "@/lib/dates";
import { TimelineGrid, type TimelineRow, type TimelineStaff, type TimelineTask } from "@/components/TimelineGrid";
import { readWeekTask } from "@/lib/timeline-weeks";
import { getI18n } from "@/lib/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const session = await requireSession();
  const { t } = await getI18n();
  const { start } = await searchParams;
  const windowStart = start ?? toISODate(addWeeks(mondayOf(new Date()), -4));
  const rangeStart = toISODate(addWeeks(new Date(`${windowStart}T00:00:00Z`), -TIMELINE_WEEK_BUFFER));
  const weeks = weekRange(rangeStart, TIMELINE_WEEK_BUFFER + TIMELINE_VISIBLE_WEEKS + TIMELINE_WEEK_BUFFER);
  const thisWeek = toISODate(mondayOf(new Date()));
  const supabase = await createClient();

  const [{ data: workstreams }, { data: tasks }, { data: weekRows }] = await Promise.all([
    supabase
      .from("workstreams")
      .select(
        "id, name, status, start_on, end_on, projects(id, code, name, status, kind, clients(name)), assignments(role_id, roles(name), people(id, display_name, hidden))",
      )
      .in("status", ["en_curso", "pausado", "mantenimiento", "finalizado"])
      .order("name"),
    supabase.from("tasks").select("id, name, color, task_roles(role_id)").is("deleted_at", null).order("name"),
    supabase
      .from("timeline_weeks")
      .select("id, workstream_id, week_start, timeline_week_tasks(task_id, tasks(id, name, color, task_roles(role_id)))")
      .in("week_start", weeks),
  ]);

  const tasksByWs: Record<string, Record<string, TimelineTask[]>> = {};
  for (const row of weekRows ?? []) {
    const list = (row.timeline_week_tasks ?? [])
      .map((twt) => readWeekTask(twt.tasks))
      .filter((task): task is TimelineTask => Boolean(task));
    tasksByWs[row.workstream_id] ??= {};
    tasksByWs[row.workstream_id][row.week_start] = list;
  }

  const rows: TimelineRow[] = (workstreams ?? []).map((ws) => {
    const project = ws.projects as
      | {
          id: string;
          code: string;
          name: string | null;
          status: string;
          kind: string;
          clients: { name: string } | { name: string }[];
        }
      | {
          id: string;
          code: string;
          name: string | null;
          status: string;
          kind: string;
          clients: { name: string } | { name: string }[];
        }[]
      | null;
    const proj = Array.isArray(project) ? project[0] : project;
    const clientRel = proj?.clients;
    const clientName = Array.isArray(clientRel) ? clientRel[0]?.name : clientRel?.name;
    const pms: string[] = [];
    const staff: TimelineStaff[] = [];
    for (const assignment of ws.assignments ?? []) {
      const role = assignment.roles as { name: string } | { name: string }[] | null;
      const roleName = Array.isArray(role) ? role[0]?.name : role?.name;
      const person = assignment.people as
        | { id?: string; display_name?: string; hidden?: boolean }
        | { id?: string; display_name?: string; hidden?: boolean }[]
        | null;
      const personRow = Array.isArray(person) ? person[0] : person;
      if (!personRow?.display_name || personRow.hidden) continue;
      if (roleName === "PM") pms.push(personRow.display_name);
      if (personRow.id && assignment.role_id) {
        staff.push({
          personId: personRow.id,
          name: personRow.display_name,
          roleId: assignment.role_id,
        });
      }
    }
    return {
      id: ws.id,
      name: ws.name,
      status: ws.status,
      start_on: ws.start_on,
      end_on: ws.end_on,
      clientName: clientName ?? "",
      projectId: proj?.id ?? ws.id,
      projectCode: proj?.code ?? "",
      projectName: proj?.name?.trim() || "",
      projectStatus: proj?.status ?? ws.status,
      pms,
      staff,
      tasksByWeek: tasksByWs[ws.id] ?? {},
    };
  });

  return (
    <div className="space-y-3">
      <PageHeader title={t.timeline.title} />
      <Suspense fallback={null}>
        <TimelineGrid
          weeks={weeks}
          windowStart={windowStart}
          rows={rows}
          tasks={(tasks ?? []).map((task) => ({
            id: task.id,
            name: task.name,
            color: task.color,
            roleIds: (task.task_roles ?? []).map((role) => role.role_id).filter(Boolean),
          }))}
          canWrite={session.canEditProjects}
          thisWeek={thisWeek}
        />
      </Suspense>
    </div>
  );
}
