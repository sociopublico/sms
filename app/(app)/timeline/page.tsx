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
import { TimelineGrid, type TimelineRow, type TimelineTask } from "@/components/TimelineGrid";
import { PageHeader } from "@/components/ui/PageHeader";

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const session = await requireSession();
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
        "id, name, status, start_on, end_on, projects(id, code, name, status, kind, clients(name)), assignments(roles(name), people(display_name, hidden))",
      )
      .in("status", ["en_curso", "pausado", "mantenimiento", "finalizado"])
      .order("name"),
    supabase.from("tasks").select("id, name, color").is("deleted_at", null).order("name"),
    supabase
      .from("timeline_weeks")
      .select("id, workstream_id, week_start, timeline_week_tasks(task_id, tasks(id, name, color))")
      .in("week_start", weeks),
  ]);

  const tasksByWs: Record<string, Record<string, TimelineTask[]>> = {};
  for (const row of weekRows ?? []) {
    const list = (row.timeline_week_tasks ?? [])
      .map((twt) => {
        const t = twt.tasks as TimelineTask | TimelineTask[] | null;
        return Array.isArray(t) ? t[0] : t;
      })
      .filter(Boolean) as TimelineTask[];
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
    const pms = (ws.assignments ?? [])
      .filter((a) => {
        const role = a.roles as { name: string } | { name: string }[] | null;
        const name = Array.isArray(role) ? role[0]?.name : role?.name;
        const person = a.people as
          | { display_name: string; hidden?: boolean }
          | { display_name: string; hidden?: boolean }[]
          | null;
        const personRow = Array.isArray(person) ? person[0] : person;
        return name === "PM" && !personRow?.hidden;
      })
      .map((a) => {
        const person = a.people as { display_name: string } | { display_name: string }[] | null;
        return Array.isArray(person) ? person[0]?.display_name : person?.display_name;
      })
      .filter(Boolean) as string[];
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
      tasksByWeek: tasksByWs[ws.id] ?? {},
    };
  });

  return (
    <div className="space-y-3">
      <PageHeader title="Timeline" />
      <Suspense fallback={null}>
        <TimelineGrid
          weeks={weeks}
          windowStart={windowStart}
          rows={rows}
          tasks={(tasks ?? []) as TimelineTask[]}
          canWrite={session.canEditProjects}
          thisWeek={thisWeek}
        />
      </Suspense>
    </div>
  );
}
