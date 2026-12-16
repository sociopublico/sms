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

  const [{ data: projects }, { data: tasks }, { data: weekRows }] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, code, name, status, kind, clients(name), assignments(role_id, roles(name), people(id, display_name, hidden))",
      )
      .in("status", ["en_curso", "pausado", "mantenimiento", "finalizado"])
      .order("name"),
    supabase.from("tasks").select("id, name, color, task_roles(role_id)").is("deleted_at", null).order("name"),
    supabase
      .from("timeline_weeks")
      .select("id, project_id, week_start, timeline_week_tasks(task_id, tasks(id, name, color, task_roles(role_id)))")
      .in("week_start", weeks),
  ]);

  const tasksByProject: Record<string, Record<string, TimelineTask[]>> = {};
  for (const row of weekRows ?? []) {
    const list = (row.timeline_week_tasks ?? [])
      .map((twt) => readWeekTask(twt.tasks))
      .filter((task): task is TimelineTask => Boolean(task));
    tasksByProject[row.project_id] ??= {};
    tasksByProject[row.project_id][row.week_start] = list;
  }

  const rows: TimelineRow[] = (projects ?? []).map((project) => {
    const clientRel = project.clients as { name: string } | { name: string }[] | null;
    const clientName = Array.isArray(clientRel) ? clientRel[0]?.name : clientRel?.name;
    const label = project.name?.trim() || project.code;
    const pms: string[] = [];
    const staff: TimelineStaff[] = [];
    for (const assignment of project.assignments ?? []) {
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
      id: project.id,
      name: label,
      status: project.status,
      start_on: null,
      end_on: null,
      clientName: clientName ?? "",
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name?.trim() || "",
      projectStatus: project.status,
      pms,
      staff,
      tasksByWeek: tasksByProject[project.id] ?? {},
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
