"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { addWeeks, formatWeekLabel, isCurrentMonth, toISODate } from "@/lib/dates";
import { AngleIcon } from "@/components/ui/AngleIcon";
import { projectPath } from "@/lib/project-path";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export type LoadCell = { person_id: string; week_start: string; load_count: number };
export type LoadDetail = {
  person_id: string;
  week_start: string;
  project_id: string;
  project_code: string;
  client_name: string;
  workstream_id: string;
  workstream_name: string;
  project_name: string;
  task_name: string;
  role_name: string;
  always_on_duty: boolean;
};

type TipWorkstream = { id: string; name: string };
type TipProject = {
  key: string;
  client_name: string;
  project_id: string;
  project_code: string;
  project_label: string;
  workstreams: TipWorkstream[];
};
type TipRole = { role: string; projects: TipProject[] };

const COMPACT_WEEKS = 6;
const SCROLL_Y_KEY = "workload-scroll-y";
const KEEP_SCROLL_KEY = "workload-keep-scroll";

function cellStyle(count: number) {
  if (count === 0) return { background: "transparent", color: undefined as string | undefined };
  const intensity = Math.min(count / 8, 1);
  return {
    background: `rgba(32, 143, 255, ${0.12 + intensity * 0.78})`,
    color: intensity > 0.45 ? "#fff" : "#202020",
  };
}

function sliceWeeks(weeks: string[], thisWeek: string, count: number) {
  if (weeks.length <= count) return weeks;
  const i = weeks.indexOf(thisWeek);
  if (i < 0) return weeks.slice(0, count);
  const start = Math.min(Math.max(0, i - 2), weeks.length - count);
  return weeks.slice(start, start + count);
}

function buildTipGroups(rows: LoadDetail[]): TipRole[] {
  const byRole = new Map<string, Map<string, TipProject & { ws: Map<string, TipWorkstream> }>>();
  for (const row of rows) {
    const role = row.role_name || "—";
    let projects = byRole.get(role);
    if (!projects) {
      projects = new Map();
      byRole.set(role, projects);
    }
    let project = projects.get(row.project_id);
    if (!project) {
      project = {
        key: row.project_id,
        client_name: row.client_name || "—",
        project_id: row.project_id,
        project_code: row.project_code,
        project_label: row.project_name?.trim() || row.project_code,
        workstreams: [],
        ws: new Map(),
      };
      projects.set(row.project_id, project);
    }
    if (!project.ws.has(row.workstream_id)) {
      project.ws.set(row.workstream_id, { id: row.workstream_id, name: row.workstream_name });
    }
  }

  return [...byRole.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "es"))
    .map(([role, projects]) => ({
      role,
      projects: [...projects.values()]
        .map(({ ws, ...project }) => ({
          ...project,
          workstreams: [...ws.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
        }))
        .sort((a, b) =>
          `${a.client_name} ${a.project_label}`.localeCompare(`${b.client_name} ${b.project_label}`, "es"),
        ),
    }));
}

export function LoadHeatmap({
  people,
  weeks,
  cells,
  details,
  cyanDotIds,
  orangeDotIds,
  thisWeek,
}: {
  people: { id: string; display_name: string }[];
  weeks: string[];
  cells: LoadCell[];
  details: LoadDetail[];
  cyanDotIds: string[];
  orangeDotIds: string[];
  thisWeek: string;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rootRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1100,
  );
  const [tip, setTip] = useState<{
    kind: "cell" | "cyan" | "orange";
    person?: string;
    week?: string;
    top: number;
    left: number;
    place: "left" | "right";
    vPlace: "center" | "above" | "below";
  } | null>(null);
  const tipHideTimer = useRef<number | null>(null);

  function clearTipHide() {
    if (tipHideTimer.current) {
      window.clearTimeout(tipHideTimer.current);
      tipHideTimer.current = null;
    }
  }

  function scheduleTipHide() {
    clearTipHide();
    tipHideTimer.current = window.setTimeout(() => setTip(null), 180);
  }
  const map = useMemo(() => {
    const result = new Map<string, number>();
    for (const cell of cells) {
      result.set(`${cell.person_id}|${cell.week_start}`, cell.load_count);
    }
    return result;
  }, [cells]);
  const cyanSet = useMemo(() => new Set(cyanDotIds), [cyanDotIds]);
  const orangeSet = useMemo(() => new Set(orangeDotIds), [orangeDotIds]);

  const visibleWeeks = compact ? sliceWeeks(weeks, thisWeek, COMPACT_WEEKS) : weeks;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply = (width: number) => setCompact(width < 1100);
    apply(el.clientWidth);
    const ro = new ResizeObserver((entries) => apply(entries[0]?.contentRect.width ?? el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (sessionStorage.getItem(KEEP_SCROLL_KEY) !== "1") return;
    const y = Number(sessionStorage.getItem(SCROLL_Y_KEY) ?? "0");
    sessionStorage.removeItem(KEEP_SCROLL_KEY);
    sessionStorage.removeItem(SCROLL_Y_KEY);
    window.scrollTo(0, y);
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [weeks[0]]);

  function rememberScroll() {
    sessionStorage.setItem(KEEP_SCROLL_KEY, "1");
    sessionStorage.setItem(SCROLL_Y_KEY, String(window.scrollY));
  }

  function hrefWith(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    const q = params.toString();
    return q ? `${pathname}?${q}` : pathname;
  }

  const step = compact ? COMPACT_WEEKS : 8;
  const prevHref = hrefWith((params) => {
    params.set("start", toISODate(addWeeks(new Date(`${weeks[0]}T00:00:00Z`), -step)));
  });
  const nextHref = hrefWith((params) => {
    params.set("start", toISODate(addWeeks(new Date(`${weeks[0]}T00:00:00Z`), step)));
  });

  const tipGroups = useMemo(() => {
    if (tip?.kind !== "cell" || !tip.person || !tip.week) return [];
    return buildTipGroups(
      details.filter((d) => d.person_id === tip.person && d.week_start === tip.week),
    );
  }, [details, tip]);

  function positionTip(el: HTMLElement) {
    const r = el.getBoundingClientRect();
    const gap = 8;
    const place: "left" | "right" = window.innerWidth - r.right > 220 ? "right" : "left";
    const tipH = Math.min(window.innerHeight * 0.7, 420);
    const midY = r.top + r.height / 2;
    let vPlace: "center" | "above" | "below" = "center";
    let top = midY;
    if (midY + tipH / 2 > window.innerHeight - 8) {
      vPlace = "above";
      top = r.top - gap;
    } else if (midY - tipH / 2 < 8) {
      vPlace = "below";
      top = r.bottom + gap;
    }
    return {
      top,
      left: place === "right" ? r.right + gap : r.left - gap,
      place,
      vPlace,
    };
  }

  function showCellTip(person: string, week: string, el: HTMLElement) {
    clearTipHide();
    setTip({ kind: "cell", person, week, ...positionTip(el) });
  }

  function showDotTip(kind: "cyan" | "orange", el: HTMLElement) {
    clearTipHide();
    setTip({ kind, ...positionTip(el) });
  }

  useEffect(
    () => () => {
      clearTipHide();
    },
    [],
  );

  return (
    <div ref={rootRef} className="w-full">
      <div className="-mx-1 overflow-x-auto overflow-y-clip">
      <table className={`w-full border-collapse text-sm ${compact ? "" : "min-w-max"}`}>
        <thead>
          <tr>
            <th className="sticky left-0 top-16 z-50 border-b border-line bg-paper px-3 py-2.5 text-left font-medium text-muted shadow-[1px_0_0_0_var(--line)]">
              {t.common.person}
            </th>
            <th className="sticky top-16 z-40 w-8 border-b border-line bg-paper p-0">
              <span className="invisible">
                <AngleIcon direction="left" />
              </span>
              <Link
                href={prevHref}
                scroll={false}
                onClick={rememberScroll}
                className="absolute inset-0 flex items-center justify-center text-navy hover:text-cyan"
                aria-label={t.common.prevWeeks}
              >
                <AngleIcon direction="left" />
              </Link>
            </th>
            {visibleWeeks.map((week) => {
              const current = week === thisWeek;
              const month = isCurrentMonth(week);
              return (
                <th
                  key={week}
                  className={`sticky top-16 z-40 min-w-16 border-b border-line px-1 py-2.5 font-medium ${
                    current ? "bg-[#ABE2FF] text-cyan" : month ? "bg-canvas text-ink" : "bg-paper text-muted"
                  }`}
                >
                  {formatWeekLabel(week)}
                  {current ? <div className="text-xs font-normal">{t.common.today}</div> : null}
                </th>
              );
            })}
            <th className="sticky top-16 z-40 w-8 border-b border-line bg-paper p-0">
              <span className="invisible">
                <AngleIcon direction="right" />
              </span>
              <Link
                href={nextHref}
                scroll={false}
                onClick={rememberScroll}
                className="absolute inset-0 flex items-center justify-center text-navy hover:text-cyan"
                aria-label={t.common.nextWeeks}
              >
                <AngleIcon direction="right" />
              </Link>
            </th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.id} className="border-t border-line">
              <td className="sticky left-0 z-10 bg-paper px-3 py-2 text-base font-medium text-ink shadow-[1px_0_0_0_var(--line)]">
                <span className="inline-flex items-center gap-2">
                  {person.display_name}
                  {orangeSet.has(person.id) ? (
                    <span
                      role="img"
                      onMouseEnter={(e) => showDotTip("orange", e.currentTarget)}
                      onMouseLeave={scheduleTipHide}
                      className="inline-block h-2 w-2 rounded-full bg-orange"
                      aria-label={t.timeline.noTasksThisOrNext}
                    />
                  ) : cyanSet.has(person.id) ? (
                    <span
                      role="img"
                      onMouseEnter={(e) => showDotTip("cyan", e.currentTarget)}
                      onMouseLeave={scheduleTipHide}
                      className="inline-block h-2 w-2 rounded-full bg-cyan"
                      aria-label={t.timeline.nextWeekZero}
                    />
                  ) : null}
                </span>
              </td>
              <td />
              {visibleWeeks.map((week) => {
                const count = map.get(`${person.id}|${week}`) ?? 0;
                const current = week === thisWeek;
                return (
                  <td
                    key={week}
                    className={`px-0.5 py-0.5 text-center ${current ? "bg-cyan/5" : ""}`}
                  >
                    <button
                      type="button"
                      aria-label={fill(t.workload.cellAria, {
                        name: person.display_name,
                        week,
                        count,
                        unit: count === 1 ? t.workload.taskOne : t.workload.taskMany,
                      })}
                      onMouseEnter={(e) => showCellTip(person.id, week, e.currentTarget)}
                      onMouseLeave={scheduleTipHide}
                      className="h-9 w-full rounded-md text-base font-bold"
                      style={cellStyle(count)}
                    >
                      {count || ""}
                    </button>
                  </td>
                );
              })}
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {tip ? (
        <div
          className={`fixed z-[110] max-h-[70vh] max-w-sm overflow-y-auto rounded-2xl border border-line bg-paper px-2.5 py-1.5 text-xs leading-tight ${
            tip.kind === "cell" && tipGroups.length ? "pointer-events-auto" : "pointer-events-none"
          }`}
          style={{
            top: tip.top,
            left: tip.left,
            transform: [
              tip.place === "right" ? "translateX(0)" : "translateX(-100%)",
              tip.vPlace === "center" ? "translateY(-50%)" : tip.vPlace === "above" ? "translateY(-100%)" : "translateY(0)",
            ].join(" "),
          }}
          onMouseEnter={clearTipHide}
          onMouseLeave={scheduleTipHide}
        >
          {tip.kind === "cyan" ? (
            <p className="font-medium text-ink">{t.timeline.nextWeekZero}</p>
          ) : tip.kind === "orange" ? (
            <p className="font-medium text-ink">{t.workload.bothWeeksZero}</p>
          ) : tipGroups.length === 0 ? (
            <p className="text-muted">{t.workload.noTasksThisWeek}</p>
          ) : (
            <ul className="space-y-2 text-ink">
              {tipGroups.map((group) => (
                <li key={group.role}>
                  <div className="font-medium text-navy">{group.role}:</div>
                  <ul className="mt-0.5 space-y-1">
                    {group.projects.map((project) => (
                      <li key={project.key}>
                        <div>
                          {project.client_name}
                          {" - "}
                          <Link
                            href={projectPath({ id: project.project_id, code: project.project_code })}
                            className="text-cyan hover:underline"
                          >
                            {project.project_label}
                          </Link>
                        </div>
                        <ul>
                          {project.workstreams.map((ws) => (
                            <li key={ws.id}>
                              <Link href={`/workstreams/${ws.id}`} className="hover:text-cyan hover:underline">
                                - {ws.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
