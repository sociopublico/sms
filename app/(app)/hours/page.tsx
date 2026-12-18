import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { HoursMatrixEditor } from "@/components/HoursMatrixEditor";
import { PageHeader } from "@/components/ui/PageHeader";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { monthLabelEs } from "@/lib/toggl-import";

type PersonJoin = { display_name: string } | { display_name: string }[] | null;

type BudgetRow = {
  person_id: string;
  raw_client_label: string;
  raw_project_label: string;
  project_id: string | null;
  estimated_hours: number | string | null;
  added_manually: boolean | null;
  people: PersonJoin;
};

type EntryRow = {
  person_id: string;
  raw_client_label: string;
  raw_project_label: string;
  project_id: string | null;
  month_start: string;
  hours: number | string | null;
  source: string;
  people: PersonJoin;
};

function personNameFrom(join: PersonJoin, fallbackId: string) {
  if (Array.isArray(join)) return join[0]?.display_name ?? fallbackId;
  return join?.display_name ?? fallbackId;
}

function asMonthStart(value: string) {
  return `${value.slice(0, 7)}-01`;
}

function eachMonth(start: string, end: string) {
  const out: string[] = [];
  let year = Number(start.slice(0, 4));
  let month = Number(start.slice(5, 7));
  const endYear = Number(end.slice(0, 4));
  const endMonth = Number(end.slice(5, 7));
  while (year < endYear || (year === endYear && month <= endMonth)) {
    out.push(`${year}-${String(month).padStart(2, "0")}-01`);
    month += 1;
    if (month === 13) {
      month = 1;
      year += 1;
    }
  }
  return out;
}

function currentMonthStart() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

async function fetchPages<T>(
  load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await load(from, from + size - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < size) return rows;
  }
}

export default async function HorasPage() {
  const session = await requirePeopleEditor();
  const { t } = await getI18n();
  const supabase = await createClient();

  const [entries, budgets, statuses, { data: people }, { data: hourModules }] = await Promise.all([
    fetchPages<EntryRow>((from, to) =>
      supabase
        .from("time_entries")
        .select(
          "person_id, raw_client_label, raw_project_label, project_id, month_start, hours, source, people(display_name)",
        )
        .order("month_start", { ascending: true })
        .order("person_id", { ascending: true })
        .range(from, to),
    ),
    fetchPages<BudgetRow>((from, to) =>
      supabase
        .from("person_project_budgets")
        .select(
          "person_id, raw_client_label, raw_project_label, project_id, estimated_hours, added_manually, people(display_name)",
        )
        .order("person_id", { ascending: true })
        .range(from, to),
    ),
    fetchPages<{ raw_client_label: string; raw_project_label: string; status: string }>((from, to) =>
      supabase
        .from("hours_project_statuses")
        .select("raw_client_label, raw_project_label, status")
        .order("raw_project_label", { ascending: true })
        .range(from, to),
    ),
    supabase.from("people").select("id, display_name").eq("hidden", false).order("display_name"),
    supabase
      .from("project_hour_modules")
      .select("raw_client_label, raw_project_label, projects(id, code, name)"),
  ]);

  const linksByLabel = new Map<string, { id: string; code: string; name: string }[]>();
  for (const row of hourModules ?? []) {
    const projectRel = row.projects as
      | { id: string; code: string; name: string | null }
      | { id: string; code: string; name: string | null }[]
      | null;
    const project = Array.isArray(projectRel) ? projectRel[0] : projectRel;
    if (!project) continue;
    const key = `${row.raw_client_label}\0${row.raw_project_label}`;
    const list = linksByLabel.get(key) ?? [];
    if (!list.some((item) => item.id === project.id)) {
      list.push({ id: project.id, code: project.code, name: project.name?.trim() || project.code });
    }
    linksByLabel.set(key, list);
  }

  const statusByProject = new Map(
    statuses.map((row) => [`${row.raw_client_label}\0${row.raw_project_label}`, row.status]),
  );

  type PersonCell = {
    personId: string;
    personName: string;
    estimatedHours: number;
    addedManually: boolean;
    byMonth: Record<string, number>;
  };

  type ProjectGroup = {
    key: string;
    client: string;
    project: string;
    projectId: string | null;
    fromSheet: boolean;
    fromReport: boolean;
    hasSheetBudget: boolean;
    people: Map<string, PersonCell>;
  };

  const groups = new Map<string, ProjectGroup>();

  function ensureGroup(client: string, project: string, projectId: string | null) {
    const key = `${client}\0${project}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        client,
        project,
        projectId,
        fromSheet: false,
        fromReport: false,
        hasSheetBudget: false,
        people: new Map(),
      };
      groups.set(key, group);
    } else if (!group.projectId && projectId) {
      group.projectId = projectId;
    }
    return group;
  }

  function ensurePerson(group: ProjectGroup, personId: string, personName: string) {
    let cell = group.people.get(personId);
    if (!cell) {
      cell = { personId, personName, estimatedHours: 0, addedManually: false, byMonth: {} };
      group.people.set(personId, cell);
    }
    return cell;
  }

  for (const budget of budgets) {
    const group = ensureGroup(budget.raw_client_label, budget.raw_project_label, budget.project_id);
    const name = personNameFrom(budget.people, budget.person_id);
    const cell = ensurePerson(group, budget.person_id, name);
    cell.estimatedHours = Number(budget.estimated_hours) || 0;
    cell.addedManually = cell.addedManually || Boolean(budget.added_manually);
    if (!budget.added_manually) group.hasSheetBudget = true;
  }

  const recordedMonths = new Set<string>();
  for (const entry of entries) {
    const month = asMonthStart(entry.month_start);
    const hours = Number(entry.hours) || 0;
    if (hours <= 0) continue;
    recordedMonths.add(month);
    const group = ensureGroup(entry.raw_client_label, entry.raw_project_label, entry.project_id);
    if (entry.source === "hours_sheet") group.fromSheet = true;
    else if (entry.source === "drive_csv") group.fromReport = true;
    const name = personNameFrom(entry.people, entry.person_id);
    const cell = ensurePerson(group, entry.person_id, name);
    cell.byMonth[month] = (cell.byMonth[month] ?? 0) + hours;
  }

  const sortedRecorded = [...recordedMonths].sort();
  const today = currentMonthStart();
  const months =
    sortedRecorded.length === 0
      ? []
      : eachMonth(sortedRecorded[0], sortedRecorded[sortedRecorded.length - 1] > today ? sortedRecorded[sortedRecorded.length - 1] : today);

  const projectRows = [...groups.values()]
    .map((group) => {
      const peopleRows = [...group.people.values()]
        .filter(
          (person) =>
            person.addedManually ||
            person.estimatedHours > 0 ||
            Object.keys(person.byMonth).length > 0,
        )
        .sort((a, b) => a.personName.localeCompare(b.personName, "es"));
      const fromSheet = group.fromSheet || statusByProject.has(group.key);
      const linkedProjects = linksByLabel.get(group.key) ?? [];
      const linkIssue: "unknown" | "unlinked" | null =
        group.projectId || linkedProjects.length
          ? null
          : fromSheet || (group.hasSheetBudget && !group.fromReport)
            ? "unlinked"
            : group.fromReport
              ? "unknown"
              : null;
      return {
        key: group.key,
        client: group.client,
        project: group.project,
        projectId: group.projectId,
        linkedProjects,
        linkIssue,
        sheetStatus: statusByProject.get(group.key) ?? "",
        people: peopleRows,
      };
    })
    .filter((group) => group.people.length > 0)
    .sort((a, b) => {
      const client = a.client.localeCompare(b.client, "es");
      return client !== 0 ? client : a.project.localeCompare(b.project, "es");
    });

  const rangeLabel =
    months.length > 0
      ? fill(t.hours.range, {
          from: monthLabelEs(months[0], t.monthsSync),
          to: monthLabelEs(months[months.length - 1], t.monthsSync),
        })
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.hours.title}
        description={t.hours.description}
        actions={
          session.canEditPeople ? (
            <a href="/hours/sync" className="text-sm font-medium text-[var(--texto)] hover:underline">
              {t.hours.syncCsv}
            </a>
          ) : null
        }
      />
      <HoursMatrixEditor
        canEdit={session.canEditPeople}
        months={months}
        catalogPeople={(people ?? []).map((person) => ({
          id: person.id,
          name: person.display_name,
        }))}
        projects={projectRows.map((project) => ({
          key: project.key,
          client: project.client,
          project: project.project,
          projectId: project.projectId,
          linkIssue: project.linkIssue,
          sheetStatus: project.sheetStatus,
          people: project.people.map((person) => ({
            id: person.personId,
            name: person.personName,
            estimatedHours: person.estimatedHours,
            hoursByMonth: person.byMonth,
          })),
        }))}
      />
      <p className="text-sm text-muted">
        {fill(t.hours.catalogLine, { people: (people ?? []).length, projects: projectRows.length })}
        {rangeLabel ? ` · ${rangeLabel}` : ""}
      </p>
    </div>
  );
}
