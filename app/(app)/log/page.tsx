import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  canRevertAudit,
  collectAuditIds,
  describeAuditEvent,
  formatLogWhen,
  type AuditLookups,
} from "@/lib/audit-format";
import { AuditDetail } from "./AuditDetail";
import { Card } from "@/components/ui/Card";
import { UrlFilterBar } from "@/components/ui/FilterBar";
import { PageHeader } from "@/components/ui/PageHeader";

const ACTION_LABEL: Record<string, string> = {
  "page.view": "Vio página",
  "users.set_role": "Cambió permiso",
  "users.add_user": "Sumó usuario",
  "users.add_editor": "Invitó editor",
  "catalog.upsert_person": "Guardó persona",
  "catalog.rename_person": "Renombró persona",
  "catalog.set_person_hidden": "Ocultó/mostró persona",
  "catalog.upsert_role": "Guardó rol",
  "catalog.archive_role": "Archivó rol",
  "catalog.upsert_task": "Guardó tarea",
  "catalog.archive_task": "Archivó tarea",
  "projects.create": "Creó proyecto",
  "projects.create_workstream": "Creó workstream",
  "projects.update": "Editó proyecto",
  "projects.update_status": "Cambió status de proyecto",
  "workstreams.create": "Creó workstream",
  "workstreams.update": "Editó workstream",
  "workstreams.update_status": "Cambió status de workstream",
  "workstreams.add_assignment": "Asignó persona",
  "workstreams.remove_assignment": "Quitó asignación",
  "deliverables.create": "Creó entregable",
  "deliverables.update": "Editó entregable",
  "deliverables.archive": "Archivó entregable",
  "deliverables.set_invoiced": "Marcó facturación de entregable",
  "timeline.set_week_tasks": "Editó timeline",
  "projects.file_retention_resolve": "Cerró retención de archivos",
  "users.set_person": "Vinculó usuario con persona",
  "hours.load_drive_file": "Importó archivo de horas",
  "hours.skip_drive_file": "Omitió archivo de horas",
  "hours.link_project_alias": "Vinculó alias de proyecto",
  "hours.unlink_project_alias": "Quitó alias de proyecto",
  "hours.update_budget": "Editó presupuesto de horas",
  "hours.update_month": "Cargó horas del mes",
  "hours.add_person": "Sumó persona en horas",
  "hours.merge_projects": "Unió proyectos de horas",
  "hours.import_sheet": "Importó planilla de horas",
  "hours.register_drive_files": "Registró archivos de Drive",
  "drive.connect": "Conectó Google Drive",
  "drive.disconnect": "Desconectó Google Drive",
  "audit.revert": "Revirtió un cambio",
  "auth.login_failed": "Falló el login",
};

const TABLE_LABEL: Record<string, string> = {
  timeline_week_tasks: "tarea del timeline",
  timeline_weeks: "semana del timeline",
  assignments: "asignación",
  workstreams: "workstream",
  projects: "proyecto",
  clients: "cliente",
  people: "persona",
  roles: "rol",
  tasks: "tarea",
  profiles: "usuario",
  editor_emails: "editor",
  admin_emails: "admin",
  app_emails: "usuario",
  person_roles: "rol de persona",
  task_roles: "rol de tarea",
};

function actionLabel(action: string) {
  if (ACTION_LABEL[action]) return ACTION_LABEL[action];
  const match = action.match(/^db\.(insert|update|delete)\.(.+)$/);
  if (match) {
    const verb = match[1] === "insert" ? "Agregó" : match[1] === "update" ? "Actualizó" : "Borró";
    return `${verb} ${TABLE_LABEL[match[2]] ?? match[2]}`;
  }
  return action;
}

function roleLabel(role: string | null) {
  if (role === "admin") return "Admin";
  if (role === "pm") return "Editor";
  if (role === "staff") return "Staff";
  if (role === "member") return "Lector";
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

export default async function LogPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; user?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const { kind, user, from, to } = await searchParams;
  const supabase = await createClient();

  let query = supabase
    .from("audit_events")
    .select(
      "id, at, actor_email, actor_role, action, path, resource_type, resource_id, payload, ok, error, reverted_at",
    )
    .order("at", { ascending: false })
    .limit(400);

  if (kind === "pages") query = query.eq("action", "page.view");
  else if (kind === "db") query = query.like("action", "db.%");
  else if (kind === "errors") query = query.eq("ok", false);
  else if (kind === "writes") query = query.not("action", "like", "db.%").neq("action", "page.view");
  if (user?.trim()) query = query.eq("actor_email", user.trim().toLowerCase());
  if (from) query = query.gte("at", `${from}T00:00:00`);
  if (to) query = query.lte("at", `${to}T23:59:59`);

  const { data: events, error } = await query;
  if (error) throw new Error(error.message);
  const rows = events ?? [];
  const [lookups, resourceNames] = await Promise.all([
    loadLookups(supabase, rows.map((event) => event.payload)),
    loadResourceNames(supabase, rows),
  ]);

  return (
    <div className="mx-auto w-full max-w-[1080px] space-y-6">
      <PageHeader
        title="Log"
        description="Cada visita y cada cambio queda acá, con una frase de lo que hizo la persona. En los cambios se puede revertir. Solo lo ven los admin."
      />
      <UrlFilterBar
        basePath="/log"
        values={{
          kind: kind ? [kind] : null,
          user: user ? [user] : null,
          from: from ? [from] : null,
          to: to ? [to] : null,
        }}
        fields={[
          {
            key: "kind",
            label: "Tipo",
            type: "single",
            options: [
              { value: "writes", label: "Acciones" },
              { value: "errors", label: "Errores" },
              { value: "pages", label: "Páginas" },
              { value: "db", label: "Base de datos" },
            ],
          },
          { key: "user", label: "Usuario", type: "text", placeholder: "mail@sociopublico.com" },
          { key: "from", label: "Desde", type: "date" },
          { key: "to", label: "Hasta", type: "date" },
        ]}
      />
      <Card className="overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[48rem] border-collapse text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">Cuando</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">Quién</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">Acción</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">Recurso</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-2.5 font-medium">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-muted">
                  No hay eventos con esos filtros.
                </td>
              </tr>
            ) : (
              rows.map((event) => (
                <tr key={event.id} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-4 py-3 text-navy">{formatLogWhen(event.at)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{event.actor_email ?? "—"}</div>
                    <div className="text-muted">{roleLabel(event.actor_role)}</div>
                  </td>
                  <td className="px-4 py-3 text-navy">
                    {actionLabel(event.action)}
                    {event.path ? <div className="text-muted">{event.path}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {TABLE_LABEL[event.resource_type ?? ""] ?? event.resource_type ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <AuditDetail
                      summary={describeAuditEvent(
                        {
                          action: event.action,
                          path: event.path,
                          payload: event.payload,
                          ok: event.ok,
                          resourceName: event.resource_id ? resourceNames[event.resource_id] : null,
                        },
                        lookups,
                      )}
                      error={event.error}
                      eventId={event.id}
                      canRevert={canRevertAudit(event.action, event.ok, event.reverted_at, event.payload)}
                      reverted={Boolean(event.reverted_at)}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
