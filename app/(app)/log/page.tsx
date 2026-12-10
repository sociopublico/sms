import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  auditActionTitle,
  auditKind,
  auditKindLabel,
  collectAuditIds,
  describeVisibleAudit,
  formatLogWhen,
  readableAuditError,
  type AuditLookups,
} from "@/lib/audit-format";
import { AuditDetail } from "./AuditDetail";
import { Card } from "@/components/ui/Card";
import { UrlFilterBar } from "@/components/ui/FilterBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import type { Dictionary } from "@/lib/i18n";

function roleLabel(role: string | null, roles: Dictionary["roles"]) {
  if (
    role === "admin" ||
    role === "pmom" ||
    role === "pm" ||
    role === "staff" ||
    role === "member" ||
    role === "cursor"
  ) {
    return roles[role];
  }
  return role ?? "—";
}

async function loadLookups(
  supabase: Awaited<ReturnType<typeof createClient>>,
  payloads: unknown[],
): Promise<AuditLookups> {
  const ids = collectAuditIds(payloads);
  const empty: AuditLookups = {
    tasks: {},
    people: {},
    roles: {},
    clients: {},
    projects: {},
    workstreams: {},
    weeks: {},
  };
  const [tasks, people, roles, clients, projects, workstreams, weeks] = await Promise.all([
    ids.tasks.size
      ? supabase.from("tasks").select("id, name").in("id", [...ids.tasks])
      : Promise.resolve({ data: [] }),
    ids.people.size
      ? supabase.from("people").select("id, display_name").in("id", [...ids.people])
      : Promise.resolve({ data: [] }),
    ids.roles.size
      ? supabase.from("roles").select("id, name").in("id", [...ids.roles])
      : Promise.resolve({ data: [] }),
    ids.clients.size
      ? supabase.from("clients").select("id, name").in("id", [...ids.clients])
      : Promise.resolve({ data: [] }),
    ids.projects.size
      ? supabase.from("projects").select("id, code").in("id", [...ids.projects])
      : Promise.resolve({ data: [] }),
    ids.workstreams.size
      ? supabase.from("workstreams").select("id, name").in("id", [...ids.workstreams])
      : Promise.resolve({ data: [] }),
    ids.weeks.size
      ? supabase
          .from("timeline_weeks")
          .select("id, week_start, workstreams(name, projects(code))")
          .in("id", [...ids.weeks])
      : Promise.resolve({ data: [] }),
  ]);

  for (const row of tasks.data ?? []) empty.tasks[row.id] = row.name;
  for (const row of people.data ?? []) empty.people[row.id] = row.display_name;
  for (const row of roles.data ?? []) empty.roles[row.id] = row.name;
  for (const row of clients.data ?? []) empty.clients[row.id] = row.name;
  for (const row of projects.data ?? []) empty.projects[row.id] = row.code;
  for (const row of workstreams.data ?? []) empty.workstreams[row.id] = row.name;
  for (const row of weeks.data ?? []) {
    const ws = row.workstreams as
      | { name: string; projects: { code: string } | { code: string }[] }
      | { name: string; projects: { code: string } | { code: string }[] }[]
      | null;
    const workstream = Array.isArray(ws) ? ws[0] : ws;
    const project = workstream?.projects;
    const projectCode = Array.isArray(project) ? project[0]?.code : project?.code;
    empty.weeks[row.id] = {
      start: row.week_start,
      workstream: workstream?.name,
      project: projectCode,
    };
  }
  return empty;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadResourceNames(
  supabase: Awaited<ReturnType<typeof createClient>>,
  events: { resource_type: string | null; resource_id: string | null }[],
) {
  const names: Record<string, string> = {};
  const projects = new Set<string>();
  const workstreams = new Set<string>();
  const people = new Set<string>();
  const roles = new Set<string>();
  const tasks = new Set<string>();
  const deliverables = new Set<string>();
  const files = new Set<string>();
  const aliases = new Set<string>();

  for (const event of events) {
    const id = event.resource_id;
    if (!id) continue;
    if (!UUID.test(id)) {
      names[id] = id;
      continue;
    }
    const type = event.resource_type;
    if (type === "project" || type === "projects") projects.add(id);
    else if (type === "workstream" || type === "workstreams") workstreams.add(id);
    else if (type === "person" || type === "people" || type === "time_entry" || type === "person_project_budget")
      people.add(id);
    else if (type === "role" || type === "roles") roles.add(id);
    else if (type === "task" || type === "tasks") tasks.add(id);
    else if (type === "deliverable" || type === "deliverables") deliverables.add(id);
    else if (type === "drive_hours_file") files.add(id);
    else if (type === "project_alias") aliases.add(id);
    else if (type === "user") names[id] = id;
  }

  const [projectRows, workstreamRows, peopleRows, roleRows, taskRows, deliverableRows, fileRows, aliasRows] =
    await Promise.all([
      projects.size
        ? supabase.from("projects").select("id, name, code").in("id", [...projects])
        : Promise.resolve({ data: [] }),
      workstreams.size
        ? supabase.from("workstreams").select("id, name").in("id", [...workstreams])
        : Promise.resolve({ data: [] }),
      people.size
        ? supabase.from("people").select("id, display_name").in("id", [...people])
        : Promise.resolve({ data: [] }),
      roles.size ? supabase.from("roles").select("id, name").in("id", [...roles]) : Promise.resolve({ data: [] }),
      tasks.size ? supabase.from("tasks").select("id, name").in("id", [...tasks]) : Promise.resolve({ data: [] }),
      deliverables.size
        ? supabase.from("deliverables").select("id, description").in("id", [...deliverables])
        : Promise.resolve({ data: [] }),
      files.size
        ? supabase.from("drive_hours_files").select("id, file_name").in("id", [...files])
        : Promise.resolve({ data: [] }),
      aliases.size
        ? supabase.from("project_aliases").select("id, alias").in("id", [...aliases])
        : Promise.resolve({ data: [] }),
    ]);

  for (const row of projectRows.data ?? []) names[row.id] = row.name ? `${row.name} (${row.code})` : row.code;
  for (const row of workstreamRows.data ?? []) names[row.id] = row.name;
  for (const row of peopleRows.data ?? []) names[row.id] = row.display_name;
  for (const row of roleRows.data ?? []) names[row.id] = row.name;
  for (const row of taskRows.data ?? []) names[row.id] = row.name;
  for (const row of deliverableRows.data ?? []) names[row.id] = row.description;
  for (const row of fileRows.data ?? []) names[row.id] = row.file_name;
  for (const row of aliasRows.data ?? []) names[row.id] = row.alias;
  return names;
}

type LogRow = {
  id: string;
  ids: string[] | null;
  at: string;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  path: string | null;
  resource_type: string | null;
  resource_id: string | null;
  payload: unknown;
  ok: boolean;
  error: string | null;
  reverted_at: string | null;
  group_count: number;
  can_revert: boolean;
};

function logKind(kind: string | undefined) {
  if (kind === "vista" || kind === "pages") return "vista";
  if (kind === "modificacion" || kind === "writes" || kind === "db" || kind === "errors") return "modificacion";
  return null;
}

export default async function LogPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; user?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const { kind, user, from, to } = await searchParams;
  const selectedKind = logKind(kind);
  const supabase = await createClient();

  const { data: events, error } = await supabase.rpc("list_audit_log", {
    p_kind: selectedKind,
    p_user: user?.trim() ? user.trim() : null,
    p_from: from ? `${from}T00:00:00` : null,
    p_to: to ? `${to}T23:59:59` : null,
  });
  if (error) throw new Error(error.message);
  const rows = (events ?? []) as LogRow[];
  const [lookups, resourceNames] = await Promise.all([
    loadLookups(supabase, rows.map((event) => event.payload)),
    loadResourceNames(supabase, rows),
  ]);

  return (
    <div className="mx-auto w-full max-w-[1080px] space-y-6">
      <PageHeader
        title={t.log.title}
        description={t.log.description}
      />
      <UrlFilterBar
        basePath="/log"
        values={{
          kind: selectedKind ? [selectedKind] : null,
          user: user ? [user] : null,
          from: from ? [from] : null,
          to: to ? [to] : null,
        }}
        fields={[
          {
            key: "kind",
            label: t.log.kind,
            type: "single",
            options: [
              { value: "vista", label: t.log.view },
              { value: "modificacion", label: t.log.change },
            ],
          },
          { key: "user", label: t.log.user, type: "text", placeholder: t.log.userPlaceholder },
          { key: "from", label: t.log.from, type: "date" },
          { key: "to", label: t.log.to, type: "date" },
        ]}
      />
      <Card className="overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[52rem] border-collapse text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">{t.log.when}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">{t.log.who}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">{t.log.action}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">{t.log.detail}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">{t.log.revert}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-muted">
                  {t.log.empty}
                </td>
              </tr>
            ) : (
              rows.map((event) => {
                const kindOf = auditKind(event.action);
                const ids = (event.ids?.length ? event.ids : [event.id]).join(",");
                return (
                  <tr key={event.id} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-navy">{formatLogWhen(event.at, locale)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">
                        {event.actor_email === "Cursor" ? "Cursor" : (event.actor_email ?? "—")}
                      </div>
                      <div className="text-muted">{roleLabel(event.actor_role, t.roles)}</div>
                    </td>
                    <td className="px-4 py-3 text-navy">
                      <div className="text-xs font-medium uppercase tracking-wide text-muted">
                        {auditKindLabel(kindOf, t.audit)}
                      </div>
                      <div>{auditActionTitle(event.action, event.path, event.payload, t.audit)}</div>
                      {event.ok === false ? (
                        <p className="mt-1 text-sm text-ink">
                          {readableAuditError(event.error, t.audit)
                            ? fill(t.log.failed, { reason: readableAuditError(event.error, t.audit) ?? "" })
                            : t.log.failedBare}
                        </p>
                      ) : null}
                      {event.path && kindOf === "vista" ? <div className="text-muted">{event.path}</div> : null}
                    </td>
                    <td className="px-4 py-3">
                      <AuditDetail
                        summary={describeVisibleAudit(
                          {
                            action: event.action,
                            path: event.path,
                            payload: event.payload,
                            ok: event.ok,
                            error: event.error,
                            resourceName: event.resource_id ? resourceNames[event.resource_id] : null,
                          },
                          lookups,
                          event.group_count,
                          t.audit,
                        )}
                        error={readableAuditError(event.error, t.audit)}
                        eventIds={ids}
                        canRevert={false}
                        reverted={false}
                      />
                    </td>
                    <td className="px-4 py-3">
                      {event.can_revert ? (
                        <AuditDetail
                          summary=""
                          error={null}
                          eventIds={ids}
                          canRevert
                          reverted={false}
                        />
                      ) : event.reverted_at ? (
                        <p className="text-xs text-muted">{t.log.reverted}</p>
                      ) : kindOf === "modificacion" && event.ok && event.action.startsWith("db.") ? (
                        <p className="text-xs text-muted">{t.log.noSnapshot}</p>
                      ) : (
                        <p className="text-muted">—</p>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
