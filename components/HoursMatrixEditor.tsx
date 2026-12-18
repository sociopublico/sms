"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import {
  addPersonToHoursProject,
  mergeHoursProjects,
  removePersonFromHoursProject,
  updateHoursProjectStatus,
  updatePersonMonthHours,
  updatePersonProjectBudget,
} from "@/app/(app)/hours-actions";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { AngleIcon } from "@/components/ui/AngleIcon";
import { fieldControlClass } from "@/components/ui/Field";
import { FormSelect } from "@/components/ui/FormSelect";
import { FilterBar, filterToggleClass } from "@/components/ui/FilterBar";
import { MarqueeText } from "@/components/ui/MarqueeText";
import { Tip } from "@/components/ui/Tip";
import { TimelineColumnHeader, type SortDir } from "@/components/TimelineColumnHeader";
import { callAction } from "@/lib/action-error";
import { formatMonthLabel, isCurrentMonth } from "@/lib/dates";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";
import { parseDurationToHours } from "@/lib/hours-sheet";
import {
  hoursStatusBucket,
  hoursStatusLabel,
  hoursStatusRank,
  type HoursStatusBucket,
} from "@/lib/hours-status";
import { formatHoursClock } from "@/lib/toggl-import";

export type HoursEditorPerson = {
  id: string;
  name: string;
  estimatedHours: number;
  hoursByMonth: Record<string, number>;
};

export type HoursCatalogPerson = {
  id: string;
  name: string;
};

export type HoursLinkIssue = "unknown" | "unlinked";

export type HoursEditorProject = {
  key: string;
  client: string;
  project: string;
  projectId: string | null;
  linkedProjects?: { id: string; code: string; name: string }[];
  linkIssue: HoursLinkIssue | null;
  sheetStatus: string;
  people: HoursEditorPerson[];
};

const COLLAPSED_KEY = "hours-collapsed-projects";
const FILTERS_KEY = "hours-filters";
const FILTERS_EVENT = "hours-filters-change";

type HoursFilterState = {
  client: string[] | null;
  project: string[] | null;
  person: string[] | null;
  statusOn: Record<HoursStatusBucket, boolean>;
};

const DEFAULT_HOURS_FILTERS: HoursFilterState = {
  client: null,
  project: null,
  person: null,
  statusOn: { activo: true, terminado: true, sin: true },
};

function subscribeHoursFilters(onChange: () => void) {
  window.addEventListener(FILTERS_EVENT, onChange);
  return () => window.removeEventListener(FILTERS_EVENT, onChange);
}

function hoursFiltersSnapshot() {
  return localStorage.getItem(FILTERS_KEY) ?? "";
}

function parseHoursFilters(raw: string): HoursFilterState {
  if (!raw) return DEFAULT_HOURS_FILTERS;
  try {
    const parsed = JSON.parse(raw) as {
      client?: unknown;
      project?: unknown;
      person?: unknown;
      statusOn?: Partial<Record<HoursStatusBucket, boolean>>;
    };
    const list = (value: unknown) =>
      value === null ? null : Array.isArray(value) ? value.filter((item) => typeof item === "string") : null;
    return {
      client: list(parsed.client),
      project: list(parsed.project),
      person: list(parsed.person),
      statusOn: {
        activo: parsed.statusOn?.activo !== false,
        terminado: parsed.statusOn?.terminado !== false,
        sin: parsed.statusOn?.sin !== false,
      },
    };
  } catch {
    return DEFAULT_HOURS_FILTERS;
  }
}

function writeHoursFilters(next: HoursFilterState) {
  localStorage.setItem(FILTERS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(FILTERS_EVENT));
}
const DESKTOP_MONTHS = 6;
const COMPACT_MONTHS = 4;

type SortKey = "client" | "project" | "person";

function loadCollapsed(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(COLLAPSED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function sumHours(byMonth: Record<string, number>) {
  let total = 0;
  for (const hours of Object.values(byMonth)) total += hours;
  return total;
}

function monthHours(byMonth: Record<string, number>, month: string) {
  return byMonth[month] ?? 0;
}

function defaultStart(months: string[], count: number) {
  const now = new Date();
  const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  let end = months.findIndex((month) => month.startsWith(current));
  if (end < 0) end = months.length - 1;
  return Math.max(0, end - count + 1);
}

function uniqueOptions(values: string[]) {
  return [...new Set(values)]
    .sort((a, b) => a.localeCompare(b, "es"))
    .map((value) => ({ value, label: value || "—" }));
}

export function HoursMatrixEditor({
  months,
  projects,
  catalogPeople,
  canEdit,
  embedded = false,
}: {
  months: string[];
  projects: HoursEditorProject[];
  catalogPeople: HoursCatalogPerson[];
  canEdit: boolean;
  embedded?: boolean;
}) {
  const [editActuals, setEditActuals] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1100,
  );
  const [endIndex, setEndIndex] = useState(() => {
    const start = defaultStart(months, DESKTOP_MONTHS);
    return Math.min(months.length - 1, start + DESKTOP_MONTHS - 1);
  });
  const [collapsed, setCollapsed] = useState<Set<string>>(() => (embedded ? new Set() : loadCollapsed()));
  const filterRaw = useSyncExternalStore(subscribeHoursFilters, hoursFiltersSnapshot, () => "");
  const filters = useMemo(() => parseHoursFilters(filterRaw), [filterRaw]);
  const { client: clientFilter, project: projectFilter, person: personFilter, statusOn } = filters;
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir } | null>({ key: "client", dir: "asc" });
  const [proyEdits, setProyEdits] = useState<Record<string, number>>({});
  const [hourEdits, setHourEdits] = useState<Record<string, number>>({});
  const [mergeFrom, setMergeFrom] = useState<HoursEditorProject | null>(null);
  const [mergeTo, setMergeTo] = useState("");
  const [statusEdits, setStatusEdits] = useState<Record<string, string>>({});
  const [removeTarget, setRemoveTarget] = useState<{
    project: HoursEditorProject;
    person: HoursEditorPerson;
  } | null>(null);
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    const apply = () => setCompact(window.innerWidth < 1100);
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  useEffect(() => {
    if (!mergeFrom && !confirmOpen && !removeTarget) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || pending) return;
      event.preventDefault();
      if (confirmOpen) setConfirmOpen(false);
      else if (removeTarget) setRemoveTarget(null);
      else setMergeFrom(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mergeFrom, confirmOpen, removeTarget, pending]);

  const memberIds = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const project of projects) map.set(project.key, project.people.map((person) => person.id));
    return map;
  }, [projects]);

  const visibleCount = Math.min(compact ? COMPACT_MONTHS : DESKTOP_MONTHS, Math.max(months.length, 1));
  const end = months.length === 0 ? 0 : Math.min(endIndex, months.length - 1);
  const start = Math.max(0, end - visibleCount + 1);
  const visibleMonths = months.slice(start, end + 1);

  const view = useMemo(() => {
    const selected = (filter: string[] | null, value: string) => filter === null || filter.includes(value);
    const rows = projects.flatMap((project) => {
      const sheetStatus = statusEdits[project.key] ?? project.sheetStatus;
      if (!embedded && !statusOn[hoursStatusBucket(sheetStatus)]) return [];
      if (!embedded && (!selected(clientFilter, project.client) || !selected(projectFilter, project.project))) return [];
      const people = project.people
        .filter((person) => embedded || selected(personFilter, person.name))
        .map((person) => {
          const hoursByMonth = { ...person.hoursByMonth };
          const prefix = `${project.key}\0${person.id}\0`;
          for (const [key, hours] of Object.entries(hourEdits)) {
            if (!key.startsWith(prefix)) continue;
            const month = key.slice(prefix.length);
            if (hours > 0) hoursByMonth[month] = hours;
            else delete hoursByMonth[month];
          }
          return {
            ...person,
            estimatedHours: proyEdits[`${project.key}\0${person.id}`] ?? person.estimatedHours,
            hoursByMonth,
          };
        });
      if (!people.length) return [];
      return [{ ...project, sheetStatus, people }];
    });

    const dir = sort?.dir === "desc" ? -1 : 1;
    if (sort?.key === "person") {
      for (const project of rows) {
        project.people.sort((a, b) => a.name.localeCompare(b.name, "es") * dir);
      }
    }
    rows.sort((a, b) => {
      const byStatus = hoursStatusRank(a.sheetStatus) - hoursStatusRank(b.sheetStatus);
      if (byStatus !== 0) return byStatus;
      if (sort?.key === "project") return a.project.localeCompare(b.project, "es") * dir;
      if (sort?.key === "person") {
        const an = a.people[0]?.name ?? "";
        const bn = b.people[0]?.name ?? "";
        return an.localeCompare(bn, "es") * dir;
      }
      const client = a.client.localeCompare(b.client, "es");
      if (sort?.key === "client") return client * dir || a.project.localeCompare(b.project, "es");
      return client || a.project.localeCompare(b.project, "es");
    });
    return rows;
  }, [embedded, projects, clientFilter, projectFilter, personFilter, sort, proyEdits, hourEdits, statusOn, statusEdits]);

  if (!projects.length) {
    if (embedded) return <p className="text-sm text-muted">{t.hours.emptyProject}</p>;
    return (
      <EmptyState
        title={t.hours.empty}
        description={t.hours.emptyHint}
        actionHref="/hours/sync"
        actionLabel={t.hours.goSync}
      />
    );
  }

  function persistCollapsed(next: Set<string>) {
    if (!embedded) sessionStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
    setCollapsed(next);
  }

  function toggleCollapsed(key: string) {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    persistCollapsed(next);
  }

  function shift(dir: -1 | 1) {
    setEndIndex((current) => {
      const bounded = Math.min(current, months.length - 1);
      const minEnd = Math.max(0, visibleCount - 1);
      return Math.max(minEnd, Math.min(months.length - 1, bounded + dir));
    });
  }

  function setSortKey(key: string, dir: SortDir) {
    if (key === "client" || key === "project" || key === "person") setSort({ key, dir });
  }

  function saveStatus(project: HoursEditorProject, bucket: HoursStatusBucket) {
    const stored = bucket === "activo" ? "Activo" : bucket === "terminado" ? "Terminado" : "";
    const previous = statusEdits[project.key] ?? project.sheetStatus;
    setStatusEdits((prev) => ({ ...prev, [project.key]: stored }));
    setError(null);
    startTransition(() => {
      void callAction(updateHoursProjectStatus({
        rawClientLabel: project.client,
        rawProjectLabel: project.project,
        status: stored,
      })).catch((err) => {
        setStatusEdits((prev) => ({ ...prev, [project.key]: previous }));
        setError(err instanceof Error ? err.message : t.hours.statusFailed);
      });
    });
  }

  return (
    <div className="space-y-4">
      {canEdit ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-paper px-4 py-3">
          <div>
            <p className="text-sm font-medium text-ink">{t.hours.manualTitle}</p>
            <p className="text-sm text-muted">{t.hours.manualBody}</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-navy">
            <span className="text-muted">{editActuals ? t.common.on : t.common.off}</span>
            <button
              type="button"
              role="switch"
              aria-checked={editActuals}
              disabled={pending}
              onClick={() => (editActuals ? setEditActuals(false) : setConfirmOpen(true))}
              className={`relative h-7 w-12 shrink-0 border border-[var(--borde)] p-0 transition-colors ${editActuals ? "bg-[var(--accion)]" : "bg-[var(--fondo-alt)]"}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-6 w-6 bg-paper transition-transform ${
 editActuals ? "translate-x-5" : "translate-x-0"
 }`}
              />
            </button>
          </label>
        </div>
      ) : null}

      {error ? <p className="bg-[var(--feedback-error)] px-3 py-2 text-sm text-ink">{error}</p> : null}

      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {embedded ? null : (
        <FilterBar
          fields={[
            { key: "client", label: t.hours.client, options: uniqueOptions(projects.map((project) => project.client)) },
            { key: "project", label: t.hours.project, options: uniqueOptions(projects.map((project) => project.project)) },
            {
              key: "person",
              label: t.hours.team,
              options: uniqueOptions(projects.flatMap((project) => project.people.map((person) => person.name))),
            },
          ]}
          aside={
            <span role="group" aria-label={t.hours.status} className="inline-flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["activo", t.hoursStatus.activo],
                  ["terminado", t.hoursStatus.terminado],
                  ["sin", t.hoursStatus.sin],
                ] as const
              ).map(([bucket, label]) => {
                const on = statusOn[bucket];
                return (
                  <button
                    key={bucket}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      writeHoursFilters({ ...filters, statusOn: { ...statusOn, [bucket]: !statusOn[bucket] } })
                    }
                    className={`border px-2.5 py-0.5 text-sm ${filterToggleClass(on)}`}
                  >
                    {label}
                  </button>
                );
              })}
              <button
                type="button"
                className="ml-1 ui-text-link"
                onClick={() => writeHoursFilters({ ...filters, statusOn: { activo: true, terminado: true, sin: true } })}
              >
                {t.common.selectAll}
              </button>
              <span className="text-line">·</span>
              <button
                type="button"
                className="ui-text-link"
                onClick={() => writeHoursFilters({ ...filters, statusOn: { activo: false, terminado: false, sin: false } })}
              >
                {t.common.deselectAll}
              </button>
            </span>
          }
          values={{ client: clientFilter, project: projectFilter, person: personFilter }}
          onChange={(key, next) => {
            if (key === "client") writeHoursFilters({ ...filters, client: next });
            else if (key === "project") writeHoursFilters({ ...filters, project: next });
            else if (key === "person") writeHoursFilters({ ...filters, person: next });
          }}
        />
        )}
        <span className="text-muted">{t.common.projects}</span>
        <button type="button" className="ui-text-link" onClick={() => persistCollapsed(new Set())}>
          {t.common.openAll}
        </button>
        <span className="text-line">·</span>
        <button
          type="button"
          className="ui-text-link"
          onClick={() => persistCollapsed(new Set(projects.map((project) => project.key)))}
        >
          {t.common.closeAll}
        </button>
      </div>

      <div className="sms-table-frame overflow-x-auto overflow-y-clip">
        <table
          className="w-full min-w-[64rem] sms-table"
          style={{
            ["--hrs-client" as string]: "8rem",
            ["--hrs-status" as string]: "9.25rem",
            ["--hrs-project" as string]: "9rem",
          }}
        >
          <thead>
            <tr>
              <th
                className="sticky left-0 top-[var(--sticky-top)] z-50 max-w-0 border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-2 py-2.5 text-left border-r border-[var(--tabla-linea)]"
                style={{ width: "var(--hrs-client)", maxWidth: "var(--hrs-client)" }}
              >
                <TimelineColumnHeader
                  label={t.hours.client}
                  sortKey="client"
                  currentSort={sort}
                  onSort={setSortKey}
                />
              </th>
              <th
                className="sticky top-[var(--sticky-top)] z-50 max-w-0 border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-2 py-2.5 text-left border-r border-[var(--tabla-linea)]"
                style={{ left: "var(--hrs-client)", width: "var(--hrs-status)", maxWidth: "var(--hrs-status)" }}
              >
                <span className="font-medium text-muted">{t.hours.status}</span>
              </th>
              <th
                className="sticky top-[var(--sticky-top)] z-50 max-w-0 border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-2 py-2.5 text-left border-r border-[var(--tabla-linea)]"
                style={{
                  left: "calc(var(--hrs-client) + var(--hrs-status))",
                  width: "var(--hrs-project)",
                  maxWidth: "var(--hrs-project)",
                }}
              >
                <TimelineColumnHeader
                  label={t.hours.project}
                  sortKey="project"
                  currentSort={sort}
                  onSort={setSortKey}
                />
              </th>
              <th className="sticky top-[var(--sticky-top)] z-40 border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-3 py-2.5 text-left">
                <TimelineColumnHeader
                  label={t.hours.team}
                  sortKey="person"
                  currentSort={sort}
                  onSort={setSortKey}
                />
              </th>
              <th className="sticky top-[var(--sticky-top)] z-40 whitespace-nowrap border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-3 py-2.5 text-left font-medium text-muted">
                PROY
              </th>
              <th className="sticky top-[var(--sticky-top)] z-40 whitespace-nowrap border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-3 py-2.5 text-left font-medium text-muted">
                <Tip label={t.hours.realTip}>
                  <span tabIndex={0} className="cursor-help outline-none">
                    REAL
                  </span>
                </Tip>
              </th>
              <th className="sticky top-[var(--sticky-top)] z-40 whitespace-nowrap border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] px-3 py-2.5 text-left font-medium text-muted">
                DIF
              </th>
              <th className="sticky top-[var(--sticky-top)] z-40 w-8 border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] p-0">
                <button
                  type="button"
                  onClick={() => shift(-1)}
                  disabled={start <= 0}
                  className="flex h-11 w-full items-center justify-center text-navy hover:underline disabled:cursor-default disabled:text-line"
                  aria-label={t.common.prevMonth}
                >
                  <AngleIcon direction="left" />
                </button>
              </th>
              {visibleMonths.map((month) => {
                const current = isCurrentMonth(month);
                return (
                  <th
                    key={month}
                    className={`sticky top-[var(--sticky-top)] z-40 whitespace-nowrap border-b border-[var(--tabla-linea)] px-2 py-2 text-center font-medium capitalize ${
 current ? "bg-[#ABE2FF] text-[var(--texto)]" : "bg-[var(--fondo-alt)] text-muted"
 }`}
                  >
                    {formatMonthLabel(month.slice(0, 7), t.monthsShort)}
                    {current ? <div className="text-xs font-normal normal-case">{t.common.today}</div> : null}
                  </th>
                );
              })}
              <th className="sticky top-[var(--sticky-top)] z-40 w-8 border-b border-[var(--tabla-linea)] bg-[var(--fondo-alt)] p-0">
                <button
                  type="button"
                  onClick={() => shift(1)}
                  disabled={end >= months.length - 1}
                  className="flex h-11 w-full items-center justify-center text-navy hover:underline disabled:cursor-default disabled:text-line"
                  aria-label={t.common.nextMonth}
                >
                  <AngleIcon direction="right" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {view.length === 0 ? (
              <tr>
                <td colSpan={8 + visibleMonths.length} className="px-4 py-8 text-muted">
                  {t.hours.emptyFilters}
                </td>
              </tr>
            ) : (
              view.map((project) => {
                const open = !collapsed.has(project.key);
                const estimated = project.people.reduce((total, person) => total + person.estimatedHours, 0);
                const real = project.people.reduce((total, person) => total + sumHours(person.hoursByMonth), 0);
                return (
                  <ProjectRows
                    key={project.key}
                    project={project}
                    open={open}
                    estimated={estimated}
                    real={real}
                    visibleMonths={visibleMonths}
                    canEditProy={canEdit}
                    canEditActuals={canEdit && editActuals}
                    pending={pending}
                    catalogPeople={catalogPeople}
                    memberIds={memberIds.get(project.key) ?? []}
                    onUnify={() => {
                      setMergeFrom(project);
                      setMergeTo("");
                    }}
                    onToggle={() => toggleCollapsed(project.key)}
                    onError={setError}
                    onProy={(personId, hours) => {
                      setProyEdits((prev) => ({ ...prev, [`${project.key}\0${personId}`]: hours }));
                    }}
                    onMonth={(personId, month, hours) => {
                      setHourEdits((prev) => ({ ...prev, [`${project.key}\0${personId}\0${month}`]: hours }));
                    }}
                    onStatus={(bucket) => saveStatus(project, bucket)}
                    onRemove={(person) => setRemoveTarget({ project, person })}
                    startTransition={startTransition}
                  />
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {mergeFrom ? (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 p-4"
          onClick={() => {
            if (!pending) setMergeFrom(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hours-merge-title"
            className="w-full max-w-md space-y-4 border border-line bg-paper p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="hours-merge-title" className="text-lg font-medium text-ink">
              {fill(t.hours.mergeTitle, { project: mergeFrom.project })}
            </h2>
            <p className="text-sm text-muted">{fill(t.hours.mergeBody, { project: mergeFrom.project })}</p>
            <FormSelect
              key={mergeFrom.key}
              defaultValue=""
              placeholder={t.hours.pickProject}
              onChange={setMergeTo}
              options={projects
                .filter((project) => project.key !== mergeFrom.key)
                .map((project) => ({
                  value: project.key,
                  label: project.client ? `${project.client} · ${project.project}` : project.project,
                }))}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setMergeFrom(null)}>
                {t.common.cancel}
              </Button>
              <Button
                type="button"
                variant="ink"
                disabled={pending || !mergeTo}
                onClick={() => {
                  const target = projects.find((project) => project.key === mergeTo);
                  if (!target) return;
                  const source = mergeFrom;
                  setError(null);
                  startTransition(async () => {
                    try {
                      await callAction(mergeHoursProjects({
                        sourceClient: source.client,
                        sourceProject: source.project,
                        targetClient: target.client,
                        targetProject: target.project,
                      }));
                      setMergeFrom(null);
                      setMergeTo("");
                      setHourEdits({});
                      setProyEdits({});
                      router.refresh();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : t.hours.mergeFailed);
                    }
                  });
                }}
              >
                {t.common.confirm}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {removeTarget ? (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 p-4"
          onClick={() => {
            if (!pending) setRemoveTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hours-remove-title"
            className="w-full max-w-md space-y-4 border border-line bg-paper p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="hours-remove-title" className="text-lg font-medium text-ink">
              {fill(t.hours.removeTitle, {
                person: removeTarget.person.name,
                project: removeTarget.project.project,
              })}
            </h2>
            <p className="text-sm text-muted">
              {sumHours(removeTarget.person.hoursByMonth) > 0
                ? fill(t.hours.removeBodyHours, {
                    hours: formatHoursClock(sumHours(removeTarget.person.hoursByMonth)),
                  })
                : t.hours.removeBody}
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={pending} onClick={() => setRemoveTarget(null)}>
                {t.common.cancel}
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={pending}
                onClick={() => {
                  const { project, person } = removeTarget;
                  setError(null);
                  startTransition(async () => {
                    try {
                      await callAction(removePersonFromHoursProject({
                        personId: person.id,
                        rawClientLabel: project.client,
                        rawProjectLabel: project.project,
                        projectId: project.projectId,
                      }));
                      setRemoveTarget(null);
                      router.refresh();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : t.hours.removeFailed);
                    }
                  });
                }}
              >
                {t.common.delete}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-ink/40 p-4"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hours-edit-title"
            className="w-full max-w-md space-y-4 border border-line bg-paper p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="hours-edit-title" className="text-lg font-medium text-ink">
              {t.hours.editTitle}
            </h2>
            <p className="text-sm text-muted">{t.hours.editBody}</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button
                type="button"
                variant="ink"
                onClick={() => {
                  setConfirmOpen(false);
                  setEditActuals(true);
                }}
              >
                {t.hours.editYes}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProjectRows({
  project,
  open,
  estimated,
  real,
  visibleMonths,
  canEditProy,
  canEditActuals,
  pending,
  catalogPeople,
  memberIds,
  onUnify,
  onToggle,
  onError,
  onProy,
  onMonth,
  onStatus,
  onRemove,
  startTransition,
}: {
  project: HoursEditorProject;
  open: boolean;
  estimated: number;
  real: number;
  visibleMonths: string[];
  canEditProy: boolean;
  canEditActuals: boolean;
  pending: boolean;
  catalogPeople: HoursCatalogPerson[];
  memberIds: string[];
  onUnify: () => void;
  onToggle: () => void;
  onError: (value: string | null) => void;
  onProy: (personId: string, hours: number) => void;
  onMonth: (personId: string, month: string, hours: number) => void;
  onStatus: (bucket: HoursStatusBucket) => void;
  onRemove: (person: HoursEditorPerson) => void;
  startTransition: (fn: () => void | Promise<void>) => void;
}) {
  const { t } = useI18n();
  const dif = estimated - real;
  return (
    <>
      <tr className="bg-canvas">
        <td
          className="sticky left-0 z-10 max-w-0 overflow-hidden bg-canvas px-2 py-2 border-r border-[var(--tabla-linea)]"
          style={{ width: "var(--hrs-client)", maxWidth: "var(--hrs-client)" }}
        >
          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              aria-expanded={open}
              aria-label={fill(open ? t.hours.closeProject : t.hours.openProject, { project: project.project })}
              onClick={onToggle}
              className="shrink-0 text-muted hover:text-navy"
            >
              <AngleIcon direction={open ? "down" : "right"} />
            </button>
            <button type="button" onClick={onToggle} className="min-w-0 flex-1 text-left">
              <MarqueeText text={project.client || "—"} className="font-medium text-ink" />
            </button>
          </div>
        </td>
        <td
          className="sticky z-10 max-w-0 overflow-hidden bg-canvas px-2 py-2 border-r border-[var(--tabla-linea)]"
          style={{ left: "var(--hrs-client)", width: "var(--hrs-status)", maxWidth: "var(--hrs-status)" }}
        >
          {canEditProy ? (
            <select
              value={hoursStatusBucket(project.sheetStatus)}
              aria-label={`${t.hours.status} ${project.project}`}
              disabled={pending}
              onChange={(event) => onStatus(event.target.value as HoursStatusBucket)}
              className="w-full truncate border border-line bg-paper px-1 py-0.5 text-sm text-navy outline-none focus:border-[var(--borde)]"
            >
              <option value="activo">{t.hoursStatus.activo}</option>
              <option value="terminado">{t.hoursStatus.terminado}</option>
              <option value="sin">{t.hoursStatus.sin}</option>
            </select>
          ) : (
            <span className="block truncate text-navy">{hoursStatusLabel(project.sheetStatus, t.hoursStatus)}</span>
          )}
        </td>
        <td
          className="sticky z-10 max-w-0 overflow-hidden bg-canvas px-2 py-2 border-r border-[var(--tabla-linea)]"
          style={{
            left: "calc(var(--hrs-client) + var(--hrs-status))",
            width: "var(--hrs-project)",
            maxWidth: "var(--hrs-project)",
          }}
        >
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1">
              <div className="min-w-0 flex-1">
                {project.projectId ? (
                  <MarqueeText
                    text={project.project}
                    href={`/projects/${project.projectId}`}
                    className="text-ink hover:underline"
                  />
                ) : (
                  <MarqueeText text={project.project} className="text-ink" />
                )}
                {(project.linkedProjects?.length ?? 0) > 1 ? (
                  <div className="truncate text-xs text-muted">
                    {project.linkedProjects?.map((linked, index) => (
                      <span key={linked.id}>
                        {index > 0 ? " · " : ""}
                        <a href={`/projects/${linked.id}`} className="ui-text-link">
                          {linked.name}
                        </a>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
              {project.linkIssue ? <HoursLinkMark issue={project.linkIssue} /> : null}
            </div>
            {canEditProy ? (
              <button type="button" onClick={onUnify} className="text-xs font-medium ui-text-link">
                {t.hours.unify}
              </button>
            ) : null}
          </div>
        </td>
        <td className="px-3 py-2 text-muted">{project.people.length}</td>
        <td className="px-3 py-2 tabular-nums text-ink">
          <HoursFigure hours={estimated} />
        </td>
        <td className="px-3 py-2 tabular-nums text-ink">
          <HoursFigure hours={real} />
        </td>
        <td className="px-3 py-2 tabular-nums text-muted">
          <HoursFigure hours={dif} />
        </td>
        <td className="bg-canvas" />
        {visibleMonths.map((month) => {
          const total = project.people.reduce((sum, person) => sum + monthHours(person.hoursByMonth, month), 0);
          return (
            <td
              key={month}
              className={`px-2 py-2 text-center tabular-nums text-ink ${isCurrentMonth(month) ? "bg-cyan/5" : ""}`}
            >
              <HoursFigure hours={total} empty="" />
            </td>
          );
        })}
        <td className="bg-canvas" />
      </tr>
      {open
        ? project.people.map((person) => (
            <PersonRow
              key={`${project.key}-${person.id}`}
              project={project}
              person={person}
              visibleMonths={visibleMonths}
              canEditProy={canEditProy}
              canEditActuals={canEditActuals}
              pending={pending}
              onError={onError}
              onProy={onProy}
              onMonth={onMonth}
              onRemove={() => onRemove(person)}
              startTransition={startTransition}
            />
          ))
        : null}
      {open && canEditProy ? (
        <AddPersonRow
          project={project}
          catalogPeople={catalogPeople}
          memberIds={memberIds}
          visibleMonths={visibleMonths}
          pending={pending}
          onError={onError}
          startTransition={startTransition}
        />
      ) : null}
    </>
  );
}

function HoursLinkMark({ issue }: { issue: HoursLinkIssue }) {
  const { t } = useI18n();
  const label =
    issue === "unknown"
      ? t.hours.unknownProject
      : t.hours.needLink;
  const tone = issue === "unknown" ? "border-danger text-danger" : "border-[var(--borde)] text-[var(--texto)]";
  return (
    <Tip label={label}>
      <span
        tabIndex={0}
        aria-label={label}
        className={`inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center border text-[11px] font-serif italic leading-none outline-none focus:border-[var(--borde)] ${tone}`}
      >
        i
      </span>
    </Tip>
  );
}

function AddPersonRow({
  project,
  catalogPeople,
  memberIds,
  visibleMonths,
  pending,
  onError,
  startTransition,
}: {
  project: HoursEditorProject;
  catalogPeople: HoursCatalogPerson[];
  memberIds: string[];
  visibleMonths: string[];
  pending: boolean;
  onError: (value: string | null) => void;
  startTransition: (fn: () => void | Promise<void>) => void;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [personId, setPersonId] = useState("");
  const taken = new Set(memberIds);
  const options = catalogPeople.filter((person) => !taken.has(person.id));

  return (
    <tr>
      <td
        className="sticky left-0 z-[1] bg-paper px-2 py-1.5 border-r border-[var(--tabla-linea)]"
        style={{ width: "var(--hrs-client)", maxWidth: "var(--hrs-client)" }}
      />
      <td
        className="sticky z-[1] bg-paper px-2 py-1.5 border-r border-[var(--tabla-linea)]"
        style={{ left: "var(--hrs-client)", width: "var(--hrs-status)", maxWidth: "var(--hrs-status)" }}
      />
      <td
        className="sticky z-[1] bg-paper px-2 py-1.5 border-r border-[var(--tabla-linea)]"
        style={{
          left: "calc(var(--hrs-client) + var(--hrs-status))",
          width: "var(--hrs-project)",
          maxWidth: "var(--hrs-project)",
        }}
      />
      <td className="px-3 py-1.5" colSpan={5 + visibleMonths.length}>
        {open ? (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={personId}
              disabled={pending || options.length === 0}
              onChange={(event) => setPersonId(event.target.value)}
              className={`${fieldControlClass} max-w-xs`}
              aria-label={`Persona para ${project.project}`}
            >
              <option value="">{options.length === 0 ? t.hours.noMorePeople : t.hours.pickPerson}</option>
              {options.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="primary"
              className="!px-3 !py-1.5 !text-xs"
              disabled={pending || !personId}
              onClick={() => {
                onError(null);
                startTransition(async () => {
                  try {
                    await callAction(addPersonToHoursProject({
                      personId,
                      rawClientLabel: project.client,
                      rawProjectLabel: project.project,
                      projectId: project.projectId,
                    }));
                    setPersonId("");
                    setOpen(false);
                    router.refresh();
                  } catch (err) {
                    onError(err instanceof Error ? err.message : t.hours.addPersonFailed);
                  }
                });
              }}
            >
              {t.common.save}
            </Button>
            <button
              type="button"
              className="text-xs text-muted hover:text-navy"
              onClick={() => {
                setOpen(false);
                setPersonId("");
              }}
            >
              {t.common.cancel}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={options.length === 0}
            className="text-sm font-medium ui-text-link disabled:cursor-not-allowed disabled:text-line disabled:no-underline"
          >
            + Persona
          </button>
        )}
      </td>
    </tr>
  );
}

function PersonRow({
  project,
  person,
  visibleMonths,
  canEditProy,
  canEditActuals,
  pending,
  onError,
  onProy,
  onMonth,
  onRemove,
  startTransition,
}: {
  project: HoursEditorProject;
  person: HoursEditorPerson;
  visibleMonths: string[];
  canEditProy: boolean;
  canEditActuals: boolean;
  pending: boolean;
  onError: (value: string | null) => void;
  onProy: (personId: string, hours: number) => void;
  onMonth: (personId: string, month: string, hours: number) => void;
  onRemove: () => void;
  startTransition: (fn: () => void) => void;
}) {
  const { t } = useI18n();
  const real = sumHours(person.hoursByMonth);
  const dif = person.estimatedHours - real;

  function saveProy(hours: number) {
    onError(null);
    onProy(person.id, hours);
    startTransition(() => {
      void callAction(updatePersonProjectBudget({
        personId: person.id,
        rawClientLabel: project.client,
        rawProjectLabel: project.project,
        projectId: project.projectId,
        estimatedHours: hours,
      })).catch((err) => {
        onError(err instanceof Error ? err.message : t.hours.saveProyFailed);
        onProy(person.id, person.estimatedHours);
      });
    });
  }

  function saveMonth(month: string, hours: number) {
    onError(null);
    onMonth(person.id, month, hours);
    startTransition(() => {
      void callAction(updatePersonMonthHours({
        personId: person.id,
        rawClientLabel: project.client,
        rawProjectLabel: project.project,
        projectId: project.projectId,
        monthStart: month,
        hours,
      })).catch((err) => {
        onError(err instanceof Error ? err.message : t.hours.saveHoursFailed);
        onMonth(person.id, month, person.hoursByMonth[month] ?? 0);
      });
    });
  }

  return (
    <tr>
      <td
        className="sticky left-0 z-[1] bg-paper px-2 py-1.5 border-r border-[var(--tabla-linea)]"
        style={{ width: "var(--hrs-client)", maxWidth: "var(--hrs-client)" }}
      />
      <td
        className="sticky z-[1] bg-paper px-2 py-1.5 border-r border-[var(--tabla-linea)]"
        style={{ left: "var(--hrs-client)", width: "var(--hrs-status)", maxWidth: "var(--hrs-status)" }}
      />
      <td
        className="sticky z-[1] bg-paper px-2 py-1.5 border-r border-[var(--tabla-linea)]"
        style={{
          left: "calc(var(--hrs-client) + var(--hrs-status))",
          width: "var(--hrs-project)",
          maxWidth: "var(--hrs-project)",
        }}
      />
      <td className="px-3 py-1.5 text-navy">
        <div className="flex items-center gap-2">
          <span>{person.name}</span>
          {canEditProy ? (
            <button
              type="button"
              onClick={onRemove}
              disabled={pending}
              aria-label={fill(t.hours.removePerson, { person: person.name, project: project.project })}
              title={fill(t.hours.removePerson, { person: person.name, project: project.project })}
              className="inline-flex h-5 w-5 items-center justify-center rounded text-base leading-none text-muted hover:bg-canvas hover:text-danger disabled:cursor-default disabled:text-line"
            >
              <span aria-hidden>×</span>
            </button>
          ) : null}
        </div>
      </td>
      <td className="px-3 py-1.5 tabular-nums text-ink">
        <HoursField
          hours={person.estimatedHours}
          editable={canEditProy}
          disabled={pending}
          onInvalid={() => onError(t.hours.proyInvalid)}
          onCommit={saveProy}
        />
      </td>
      <td className="px-3 py-1.5 tabular-nums text-ink">
        <HoursFigure hours={real} />
      </td>
      <td className="px-3 py-1.5 tabular-nums text-muted">
        <HoursFigure hours={dif} />
      </td>
      <td />
      {visibleMonths.map((month) => (
        <td
          key={`${person.id}-${month}`}
          className={`px-2 py-1.5 text-center tabular-nums text-navy ${isCurrentMonth(month) ? "bg-cyan/5" : ""}`}
        >
          <HoursField
            hours={monthHours(person.hoursByMonth, month)}
            editable={canEditActuals}
            disabled={pending}
            onInvalid={() => onError(t.hours.hoursInvalid)}
            onCommit={(hours) => saveMonth(month, hours)}
          />
        </td>
      ))}
      <td />
    </tr>
  );
}

function HoursField({
  hours,
  editable,
  disabled,
  onInvalid,
  onCommit,
}: {
  hours: number;
  editable: boolean;
  disabled: boolean;
  onInvalid: () => void;
  onCommit: (hours: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? formatHoursClock(hours);
  if (!editable) return <HoursFigure hours={hours} empty="" />;
  const negative = draft !== null ? draft.trim().startsWith("-") : hours < 0;
  return (
    <input
      value={shown}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft === null) return;
        const raw = draft.trim();
        setDraft(null);
        const parsed = raw === "" ? 0 : parseDurationToHours(raw);
        if (parsed === null) {
          onInvalid();
          return;
        }
        if (Math.abs(parsed - hours) < 0.001) return;
        onCommit(parsed);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
        (event.target as HTMLInputElement).blur();
      }}
      className={`w-20 border px-2 py-1 text-right tabular-nums outline-none focus:border-[var(--borde)] ${
 negative ? "border-danger/30 bg-[var(--feedback-error)] text-ink" : "border-line bg-paper"
 }`}
      placeholder="0:00"
    />
  );
}

function HoursFigure({ hours, empty = "—" }: { hours: number; empty?: string }) {
  const text = formatHoursClock(hours);
  if (!text) return empty ? <>{empty}</> : null;
  if (hours < 0) {
    return <span className="bg-[var(--feedback-error)] px-1 text-ink">{text}</span>;
  }
  return <>{text}</>;
}
