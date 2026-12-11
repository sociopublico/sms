"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  addWeeks,
  formatMonthLabel,
  formatWeekLabel,
  fullMonthIds,
  isCurrentMonth,
  mondaysOfMonth,
  STATUS_OPTIONS,
  statusText,
  TIMELINE_VISIBLE_WEEKS,
  TIMELINE_WEEK_BUFFER,
  toISODate,
  weekRange,
} from "@/lib/dates";
import { fetchTasksByWeek, mergeWeekMaps } from "@/lib/timeline-weeks";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";
import { setWeekTasks } from "@/app/(app)/project-actions";
import { Button } from "@/components/ui/Button";
import { MarqueeText } from "@/components/ui/MarqueeText";
import { AngleIcon } from "@/components/ui/AngleIcon";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { FilterBar } from "@/components/ui/FilterBar";
import { TimelineColumnHeader, type SortDir } from "@/components/TimelineColumnHeader";
import { projectPath } from "@/lib/project-path";

export type TimelineTask = { id: string; name: string; color: string; roleIds: string[] };
export type TimelineStaff = { personId: string; name: string; roleId: string };
export type TimelineRow = {
  id: string;
  name: string;
  status: string;
  start_on: string | null;
  end_on: string | null;
  clientName: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  projectStatus: string;
  pms: string[];
  staff: TimelineStaff[];
  tasksByWeek: Record<string, TimelineTask[]>;
};

const STATUS_RANK: Record<string, number> = {
  en_curso: 0,
  pausado: 1,
  mantenimiento: 2,
  finalizado: 3,
};

const EMPTY = "—";
const COMPACT_WEEKS = 6;
const VISIBLE_MONTHS = 6;
const COMPACT_MONTHS = 4;
const SCROLL_Y_KEY = "timeline-scroll-y";
const KEEP_SCROLL_KEY = "timeline-keep-scroll";
const COLLAPSED_KEY = "timeline-collapsed-projects";
const FILTERS_KEY = "timeline-filters";
const NESTED_BG = "bg-[#f6f6f6]";
const HOT_BG = "bg-[#f7f7f7]";
const FILTER_KEYS = ["st", "cl", "ws", "pm", "sort", "dir"] as const;

type TimelineSelection = { ws: string; anchor: string; focus: string };
type StoredFilters = {
  st: string[] | null;
  cl: string[] | null;
  ws: string[] | null;
  pm: string[] | null;
  sort: string | null;
  dir: "asc" | "desc" | null;
};
type MoveConflict = { week: string; names: string[] };

type TimelineMode = "week" | "month";
type TimelineLayer = "tasks" | "people";
type TimelineCol = {
  id: string;
  weeks: string[];
  label: string;
  current: boolean;
  tint: boolean;
};

function buildColumns(weeks: string[], mode: TimelineMode, thisWeek: string, months: readonly string[]): TimelineCol[] {
  if (mode === "week") {
    return weeks.map((week) => ({
      id: week,
      weeks: [week],
      label: formatWeekLabel(week),
      current: week === thisWeek,
      tint: isCurrentMonth(week),
    }));
  }
  const thisMonth = thisWeek.slice(0, 7);
  return fullMonthIds(weeks).map((id) => {
    const [year, month] = id.split("-").map(Number);
    return {
      id,
      weeks: mondaysOfMonth(year, month),
      label: formatMonthLabel(id, months),
      current: id === thisMonth,
      tint: false,
    };
  });
}

function columnIds(weeks: string[], mode: TimelineMode) {
  return mode === "month" ? fullMonthIds(weeks) : weeks;
}

function countSpan(weeks: string[], lists: TimelineTask[][]) {
  const counts = new Map<string, { task: TimelineTask; seen: Set<string> }>();
  weeks.forEach((week, index) => {
    for (const task of lists[index] ?? []) {
      const hit = counts.get(task.id);
      if (hit) hit.seen.add(week);
      else counts.set(task.id, { task, seen: new Set([week]) });
    }
  });
  return [...counts.values()].map(({ task, seen }) => ({ task, count: seen.size }));
}

function relativeLuminance(color: string) {
  const hex = color.trim().replace("#", "");
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((c) => c + c)
          .join("")
      : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a: number, b: number) {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

function contrastText(color: string) {
  const bg = relativeLuminance(color);
  const ink = relativeLuminance("#202020");
  const white = 1;
  return contrastRatio(ink, bg) >= contrastRatio(white, bg) ? "#202020" : "#ffffff";
}

const PERSON_COLOR = "#202020";
const LANE_H = 22;

type Pill = { key: string; label: string; title: string; color: string; badge?: string };
type Bar = Pill & { start: number; span: number; lane: number };
type PersonHit = { personId: string; name: string; count: number };

function taskIsCovered(task: TimelineTask, staff: TimelineStaff[]) {
  const roles = task.roleIds ?? [];
  if (!roles.length) return false;
  return staff.some((member) => roles.includes(member.roleId));
}

function taskPills(
  weeks: string[],
  sources: { tasks: (week: string) => TimelineTask[]; staff: TimelineStaff[] }[],
): Pill[] {
  const lists = weeks.map((week) => unionTasks(sources.map((source) => source.tasks(week))));
  return countSpan(weeks, lists)
    .sort((a, b) => a.task.name.localeCompare(b.task.name, "es"))
    .map(({ task, count }) => {
      const covered = weeks.some((week) =>
        sources.some((source) => {
          const hit = source.tasks(week).find((item) => item.id === task.id);
          return Boolean(hit && taskIsCovered(hit, source.staff));
        }),
      );
      const name = covered ? task.name : `* ${task.name}`;
      return {
        key: task.id,
        label: name,
        title: count > 1 ? `${name} · ${count} semanas` : name,
        color: task.color || "#64748b",
        badge: count > 1 ? `+${count - 1}` : undefined,
      };
    });
}

type TipLine = { key: string; person: string | null; detail: string };

function cellTipLines(
  weeks: string[],
  staff: TimelineStaff[],
  tasksAt: (week: string) => TimelineTask[],
): TipLine[] {
  const tasks = new Map<string, TimelineTask>();
  for (const week of weeks) {
    for (const task of tasksAt(week)) tasks.set(task.id, task);
  }
  const byPerson = new Map<string, { name: string; tasks: Map<string, string> }>();
  const covered = new Set<string>();
  for (const task of tasks.values()) {
    const roles = task.roleIds ?? [];
    const people = staff.filter((member) => roles.includes(member.roleId));
    if (!people.length) continue;
    covered.add(task.id);
    for (const person of people) {
      const hit = byPerson.get(person.personId) ?? { name: person.name, tasks: new Map<string, string>() };
      hit.tasks.set(task.id, task.name);
      byPerson.set(person.personId, hit);
    }
  }
  const lines: TipLine[] = [...byPerson.entries()]
    .sort((a, b) => a[1].name.localeCompare(b[1].name, "es"))
    .map(([id, hit]) => ({
      key: id,
      person: hit.name,
      detail: [...hit.tasks.values()].sort((a, b) => a.localeCompare(b, "es")).join(", "),
    }));
  for (const task of [...tasks.values()]
    .filter((task) => !covered.has(task.id))
    .sort((a, b) => a.name.localeCompare(b.name, "es"))) {
    lines.push({ key: task.id, person: null, detail: task.name });
  }
  return lines;
}

function personActivity(tasks: TimelineTask[], staff: TimelineStaff[]): PersonHit[] {
  const acc = new Map<string, { name: string; tasks: Set<string>; roles: Set<string> }>();
  for (const task of tasks) {
    const roles = task.roleIds ?? [];
    if (!roles.length) continue;
    for (const member of staff) {
      if (!roles.includes(member.roleId)) continue;
      const hit = acc.get(member.personId) ?? {
        name: member.name,
        tasks: new Set<string>(),
        roles: new Set<string>(),
      };
      hit.tasks.add(task.id);
      hit.roles.add(member.roleId);
      acc.set(member.personId, hit);
    }
  }
  return [...acc.entries()].map(([personId, hit]) => ({
    personId,
    name: hit.name,
    count: Math.max(hit.tasks.size, hit.roles.size),
  }));
}

function sumPeople(lists: PersonHit[][]) {
  const acc = new Map<string, PersonHit>();
  for (const list of lists) {
    for (const item of list) {
      const prev = acc.get(item.personId);
      if (!prev) acc.set(item.personId, { ...item });
      else prev.count += item.count;
    }
  }
  return [...acc.values()];
}

function maxPeople(lists: PersonHit[][]) {
  const acc = new Map<string, PersonHit>();
  for (const list of lists) {
    for (const item of list) {
      const prev = acc.get(item.personId);
      if (!prev || item.count > prev.count) acc.set(item.personId, { ...item });
    }
  }
  return [...acc.values()];
}

function peoplePills(items: PersonHit[]): Pill[] {
  return items
    .filter((item) => item.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "es") || a.personId.localeCompare(b.personId))
    .map((item) => {
      const label = item.count > 1 ? `${item.name} x ${item.count}` : item.name;
      return { key: item.personId, label, title: label, color: PERSON_COLOR };
    });
}

function peopleColumn(
  weeks: string[],
  sources: { tasks: (week: string) => TimelineTask[]; staff: TimelineStaff[] }[],
) {
  const weekly = weeks.map((week) =>
    sumPeople(sources.map((source) => personActivity(source.tasks(week), source.staff))),
  );
  return peoplePills(weeks.length > 1 ? maxPeople(weekly) : (weekly[0] ?? []));
}

function barsFromColumns(columns: Pill[][]): Bar[] {
  const open = new Map<string, { pill: Pill; start: number; end: number }>();
  const closed: { pill: Pill; start: number; end: number }[] = [];
  const idOf = (pill: Pill) => `${pill.key}\0${pill.label}\0${pill.color}`;
  columns.forEach((pills, index) => {
    const present = new Set<string>();
    for (const pill of pills) {
      const id = idOf(pill);
      present.add(id);
      const current = open.get(id);
      if (current && current.end === index - 1) current.end = index;
      else {
        if (current) closed.push(current);
        open.set(id, { pill, start: index, end: index });
      }
    }
    for (const [id, current] of open) {
      if (!present.has(id)) {
        closed.push(current);
        open.delete(id);
      }
    }
  });
  for (const current of open.values()) closed.push(current);
  const laneEnds: number[] = [];
  return closed
    .sort((a, b) => a.start - b.start || b.end - a.end || a.pill.label.localeCompare(b.pill.label, "es"))
    .map((run) => {
      let lane = laneEnds.findIndex((end) => end < run.start);
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.push(run.end);
      } else laneEnds[lane] = run.end;
      return { ...run.pill, start: run.start, span: run.end - run.start + 1, lane };
    });
}

function trackMin(bars: Bar[]) {
  const lanes = bars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
  return Math.max(40, lanes * LANE_H + 20);
}

function WeekBars({
  bars,
  count,
  pinFrom,
  pinCount,
}: {
  bars: Bar[];
  count: number;
  pinFrom: number;
  pinCount: number;
}) {
  if (!bars.length || count <= 0) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1">
      {bars.map((bar) => {
        const textColor = contrastText(bar.color);
        const visStart = Math.max(bar.start, pinFrom);
        const visEnd = Math.min(bar.start + bar.span, pinFrom + pinCount);
        const vis = visEnd - visStart;
        return (
          <span
            key={`${bar.key}-${bar.start}`}
            title={bar.title}
            className="absolute overflow-hidden rounded-md text-xs"
            style={{
              left: `calc(${(bar.start * 100) / count}% + 4px)`,
              width: `calc(${(bar.span * 100) / count}% - 8px)`,
              top: bar.lane * LANE_H,
              height: LANE_H - 2,
              background: bar.color,
              color: textColor,
            }}
          >
            {vis > 0 ? (
              <span
                className="absolute inset-y-0 flex min-w-0 items-center gap-1 overflow-hidden px-1"
                style={{
                  left: `${((visStart - bar.start) / bar.span) * 100}%`,
                  width: `${(vis / bar.span) * 100}%`,
                }}
              >
                <span className="min-w-0 truncate">{bar.label}</span>
                {bar.span === 1 && bar.badge ? (
                  <span
                    className="shrink-0 rounded px-1 font-medium tabular-nums"
                    style={{
                      background: textColor === "#ffffff" ? "rgba(0,0,0,0.2)" : "rgba(22,34,47,0.12)",
                    }}
                  >
                    {bar.badge}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

function uniqueSorted(values: string[]) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, "es"));
}

function projectAlphaLabel(row: { projectName: string; projectCode: string; name?: string }) {
  return row.projectName || row.projectCode || row.name || EMPTY;
}

const NONE = "__none__";

function paramsList(search: URLSearchParams, key: string) {
  const all = search.getAll(key);
  if (all.length === 0) return null;
  if (all.length === 1 && all[0] === NONE) return [];
  return all.filter((value) => value !== NONE);
}

function weeksBetween(anchor: string, focus: string, ordered: string[]) {
  const start = ordered.indexOf(anchor);
  const end = ordered.indexOf(focus);
  if (start < 0 || end < 0) return [focus];
  const [from, to] = start <= end ? [start, end] : [end, start];
  return ordered.slice(from, to + 1);
}

function shiftWeek(iso: string, delta: number) {
  return toISODate(addWeeks(new Date(`${iso}T00:00:00Z`), delta));
}

function listOrNull(value: unknown) {
  if (value === null) return null;
  if (!Array.isArray(value)) return null;
  return value.filter((item) => typeof item === "string");
}

function readStoredFilters(): StoredFilters | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(FILTERS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredFilters>;
    return {
      st: listOrNull(parsed.st),
      cl: listOrNull(parsed.cl),
      ws: listOrNull(parsed.ws),
      pm: listOrNull(parsed.pm),
      sort: typeof parsed.sort === "string" ? parsed.sort : null,
      dir: parsed.dir === "desc" ? "desc" : parsed.dir === "asc" ? "asc" : null,
    };
  } catch {
    return null;
  }
}

function filtersActive(filters: StoredFilters) {
  return Boolean(filters.st || filters.cl || filters.ws || filters.pm || filters.sort);
}

function applyStoredFilters(params: URLSearchParams, filters: StoredFilters) {
  for (const key of ["st", "cl", "ws", "pm"] as const) {
    params.delete(key);
    const values = filters[key];
    if (!values) continue;
    if (values.length === 0) params.append(key, NONE);
    else for (const value of values) params.append(key, value);
  }
  if (filters.sort) {
    params.set("sort", filters.sort);
    params.set("dir", filters.dir === "desc" ? "desc" : "asc");
  } else {
    params.delete("sort");
    params.delete("dir");
  }
}

function rowBg(nested: boolean, hot: boolean) {
  if (hot) return HOT_BG;
  if (nested) return NESTED_BG;
  return "bg-paper";
}

function weekBg(nested: boolean, hot: boolean, current: boolean) {
  if (hot) return HOT_BG;
  if (current) return "bg-cyan/5";
  if (nested) return NESTED_BG;
  return "bg-paper";
}

function indexTasks(rows: TimelineRow[]) {
  const map: Record<string, Record<string, TimelineTask[]>> = {};
  for (const row of rows) map[row.id] = row.tasksByWeek;
  return map;
}

type ProjectGroup = {
  projectId: string;
  projectCode: string;
  projectName: string;
  projectStatus: string;
  clientName: string;
  pms: string[];
  workstreams: TimelineRow[];
};

function loadCollapsed(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(COLLAPSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function unionTasks(lists: TimelineTask[][]) {
  const seen = new Map<string, TimelineTask>();
  for (const list of lists) {
    for (const task of list) seen.set(task.id, task);
  }
  return [...seen.values()];
}

export function TimelineGrid({
  weeks,
  windowStart,
  rows,
  tasks,
  canWrite,
  thisWeek,
  embedded = false,
}: {
  weeks: string[];
  windowStart: string;
  rows: TimelineRow[];
  tasks: TimelineTask[];
  canWrite: boolean;
  thisWeek: string;
  embedded?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rootRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1100,
  );
  const [open, setOpen] = useState<{ ws: string; week: string } | null>(null);
  const [editorPos, setEditorPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
  } | null>(null);
  const [selected, setSelected] = useState<TimelineSelection | null>(null);
  const [moveAsk, setMoveAsk] = useState<{ delta: number; conflicts: MoveConflict[] } | null>(null);
  const [painting, setPainting] = useState(false);
  const [dragPx, setDragPx] = useState(0);
  const [dragCols, setDragCols] = useState(0);
  const [copied, setCopied] = useState<{ ws: string; week: string } | null>(null);
  const [overrides, setOverrides] = useState<Record<string, TimelineTask[]>>({});
  const [collapsed, setCollapsed] = useState<Set<string>>(() => (embedded ? new Set() : loadCollapsed()));
  const [range, setRange] = useState(weeks);
  const [cursor, setCursor] = useState(windowStart);
  const [mode, setMode] = useState<TimelineMode>(searchParams.get("view") === "month" ? "month" : "week");
  const [layer, setLayer] = useState<TimelineLayer>(searchParams.get("layer") === "people" ? "people" : "tasks");
  const [shown, setShown] = useState<TimelineMode>(mode);
  const [monthCursor, setMonthCursor] = useState(windowStart.slice(0, 7));
  const [modeFx, setModeFx] = useState<"idle" | "out" | "in">("idle");
  const [weekMap, setWeekMap] = useState(() => indexTasks(rows));
  const [slide, setSlide] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [snap, setSnap] = useState(false);
  const serverKey = `${windowStart}|${weeks[0] ?? ""}|${weeks[weeks.length - 1] ?? ""}|${rows.map((row) => row.id).join(",")}`;
  const [syncedKey, setSyncedKey] = useState(serverKey);
  if (syncedKey !== serverKey) {
    setSyncedKey(serverKey);
    setRange(weeks);
    setCursor(windowStart);
    setMonthCursor(windowStart.slice(0, 7));
    setWeekMap(indexTasks(rows));
    setOverrides({});
    setSlide(0);
    setAnimating(false);
    setSnap(true);
  }
  const [tip, setTip] = useState<{
    rowId: string;
    week: string;
    top: number;
    left: number;
    place: "left" | "right";
    vPlace: "center" | "above" | "below";
  } | null>(null);
  const [, startTransition] = useTransition();
  const clipRef = useRef<string[]>([]);
  const selectedRef = useRef(selected);
  const rowsRef = useRef(rows);
  const weeksRef = useRef(weeks);
  const overridesRef = useRef(overrides);
  const weekMapRef = useRef(weekMap);
  const rangeRef = useRef(range);
  const cursorRef = useRef(cursor);
  const extendLocks = useRef({ prev: false, next: false });
  const animatingRef = useRef(false);
  const slideDirRef = useRef<1 | -1>(1);
  const tipTimer = useRef<number | null>(null);
  const viewRef = useRef(mode);
  const shownRef = useRef(shown);
  const monthCursorRef = useRef(monthCursor);
  const weekAnchorRef = useRef(windowStart);
  const fxRef = useRef(modeFx);
  const visibleCountRef = useRef(TIMELINE_VISIBLE_WEEKS);
  const modeTimer = useRef<number | null>(null);
  const filtersReady = useRef(false);
  const requestMoveRef = useRef<(delta: number) => void>(() => undefined);
  const slideRef = useRef<(dir: 1 | -1) => void>(() => undefined);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef(layer);
  const paintRef = useRef<{ ws: string; anchor: string; dragged: boolean } | null>(null);
  const suppressClick = useRef(false);
  const moveDragRef = useRef<{ x: number; width: number; delta: number } | null>(null);

  const sortKey = searchParams.get("sort");
  const sortDir = (searchParams.get("dir") === "desc" ? "desc" : "asc") as SortDir;
  const effectiveSort = sortKey ?? "client";
  const currentSort = { key: effectiveSort, dir: sortKey ? sortDir : "asc" };
  const statusFilter = paramsList(searchParams, "st");
  const clientFilter = paramsList(searchParams, "cl");
  const pmFilter = paramsList(searchParams, "pm");
  const nameFilter = paramsList(searchParams, "ws");

  useEffect(() => {
    if (embedded) return;
    if (!filtersReady.current) {
      filtersReady.current = true;
      const urlHas = FILTER_KEYS.some((key) => searchParams.has(key));
      if (!urlHas) {
        const stored = readStoredFilters();
        if (stored && filtersActive(stored)) {
          sessionStorage.setItem(KEEP_SCROLL_KEY, "1");
          sessionStorage.setItem(SCROLL_Y_KEY, String(window.scrollY));
          const params = new URLSearchParams(searchParams.toString());
          params.set("start", cursorRef.current);
          if (viewRef.current === "month") params.set("view", "month");
          else params.delete("view");
          applyStoredFilters(params, stored);
          const query = params.toString();
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
          return;
        }
      }
    }
    const stored: StoredFilters = {
      st: paramsList(searchParams, "st"),
      cl: paramsList(searchParams, "cl"),
      ws: paramsList(searchParams, "ws"),
      pm: paramsList(searchParams, "pm"),
      sort: searchParams.get("sort"),
      dir: searchParams.get("dir") === "desc" ? "desc" : searchParams.get("sort") ? "asc" : null,
    };
    localStorage.setItem(FILTERS_KEY, JSON.stringify(stored));
  }, [embedded, pathname, router, searchParams]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const apply = (width: number) => setCompact(width < 1100);
    apply(el.clientWidth);
    const ro = new ResizeObserver((entries) => apply(entries[0]?.contentRect.width ?? el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let acc = 0;
    let last = 0;
    function onWheel(event: WheelEvent) {
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el!.clientWidth : 1;
      const raw = event.deltaX === 0 && event.shiftKey ? event.deltaY : event.deltaX;
      if (raw === 0 || (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
      const dx = raw * scale;
      const canScroll = dx > 0 ? el!.scrollLeft + el!.clientWidth < el!.scrollWidth - 1 : el!.scrollLeft > 0;
      if (canScroll) return;
      event.preventDefault();
      if (event.timeStamp - last > 250 || Math.sign(acc) !== Math.sign(dx)) acc = 0;
      last = event.timeStamp;
      acc += dx;
      if (Math.abs(acc) < 80) return;
      slideRef.current(acc > 0 ? 1 : -1);
      acc = 0;
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const visibleCount =
    shown === "month"
      ? compact
        ? COMPACT_MONTHS
        : VISIBLE_MONTHS
      : compact
        ? COMPACT_WEEKS
        : TIMELINE_VISIBLE_WEEKS;
  const columns = useMemo(() => buildColumns(range, shown, thisWeek, t.monthsShort), [range, shown, thisWeek, t.monthsShort]);
  const activeId = shown === "week" ? cursor : monthCursor;
  let cursorIndex = columns.findIndex((col) => col.id === activeId);
  if (cursorIndex < 0) {
    cursorIndex = columns.findIndex((col) => col.id >= activeId);
    if (cursorIndex < 0) cursorIndex = Math.max(columns.length - 1, 0);
  }
  const visibleCols = columns.slice(cursorIndex, cursorIndex + visibleCount);
  const sliceStart = Math.max(0, cursorIndex - 1);
  const sliceEnd = Math.min(columns.length, cursorIndex + visibleCount + 1);
  const trackCols = columns.slice(sliceStart, sliceEnd);
  const offsetCols = cursorIndex - sliceStart + slide;
  const trackStyle: CSSProperties | undefined = trackCols.length
    ? {
        width: `${(trackCols.length / visibleCount) * 100}%`,
        transform: `translateX(-${(offsetCols * 100) / trackCols.length}%)`,
      }
    : undefined;
  const colWidth = `${100 / Math.max(trackCols.length, 1)}%`;
  const trackClass = `tl-week-track flex h-full items-stretch ${snap ? "tl-week-snap" : ""}`;
  const fxClass = modeFx === "out" ? "tl-cols-out" : modeFx === "in" ? "tl-cols-in" : "";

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

  async function extendRange(dir: -1 | 1) {
    const key = dir < 0 ? "prev" : "next";
    if (extendLocks.current[key]) return;
    extendLocks.current[key] = true;
    try {
      const current = rangeRef.current;
      if (!current.length) return;
      const count = TIMELINE_WEEK_BUFFER;
      const extra =
        dir < 0
          ? weekRange(toISODate(addWeeks(new Date(`${current[0]}T00:00:00Z`), -count)), count)
          : weekRange(toISODate(addWeeks(new Date(`${current[current.length - 1]}T00:00:00Z`), 1)), count);
      const fetched = await fetchTasksByWeek(extra);
      setWeekMap((prev) => {
        const next = mergeWeekMaps(prev, fetched);
        weekMapRef.current = next;
        return next;
      });
      if (!animatingRef.current) setSnap(true);
      setRange((prev) => {
        const have = new Set(prev);
        const novel = extra.filter((week) => !have.has(week));
        const next = novel.length === 0 ? prev : dir < 0 ? [...novel, ...prev] : [...prev, ...novel];
        rangeRef.current = next;
        return next;
      });
    } catch {
      // Si falla la precarga, el próximo movimiento lo reintenta.
    } finally {
      extendLocks.current[key] = false;
    }
  }

  function replaceUrl(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    const query = params.toString();
    const url = query ? `${pathname}?${query}` : pathname;
    const state = window.history.state as { __NA?: unknown; _N?: unknown } | null;
    if (state?.__NA || state?._N) window.history.replaceState(state, "", url);
  }

  function applyCursor(next: string) {
    cursorRef.current = next;
    setCursor(next);
    replaceUrl((params) => {
      params.set("start", next);
      if (viewRef.current === "month") params.set("view", "month");
      else params.delete("view");
    });
  }

  function applyColumn(id: string) {
    if (shownRef.current === "month") {
      monthCursorRef.current = id;
      setMonthCursor(id);
      const first = rangeRef.current.find((week) => week.startsWith(id));
      if (first) applyCursor(first);
      return;
    }
    applyCursor(id);
  }

  function beginSlide(dir: 1 | -1) {
    if (animatingRef.current || fxRef.current !== "idle") return;
    const list = columnIds(rangeRef.current, shownRef.current);
    const count = visibleCountRef.current;
    const index = list.indexOf(shownRef.current === "month" ? monthCursorRef.current : cursorRef.current);
    if (index < 0) return;
    const next = list[index + dir];
    const entering = list[dir > 0 ? index + count : index - 1];
    if (!next || !entering) {
      void extendRange(dir).then(() => {
        if (fxRef.current !== "idle") return;
        const again = columnIds(rangeRef.current, shownRef.current);
        const at = again.indexOf(shownRef.current === "month" ? monthCursorRef.current : cursorRef.current);
        const againCount = visibleCountRef.current;
        if (again[at + dir] && again[dir > 0 ? at + againCount : at - 1]) beginSlide(dir);
      });
      return;
    }
    const buffer = shownRef.current === "month" ? 3 : 12;
    const remainingBefore = index + dir;
    const remainingAfter = list.length - (remainingBefore + count);
    if (dir < 0 && remainingBefore < buffer) void extendRange(-1);
    if (dir > 0 && remainingAfter < buffer) void extendRange(1);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyColumn(next);
      return;
    }
    slideDirRef.current = dir;
    animatingRef.current = true;
    setSlide(dir);
    setAnimating(true);
  }

  function finishSlide(event: React.TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
    if (!animatingRef.current) return;
    const dir = slideDirRef.current;
    animatingRef.current = false;
    const list = columnIds(rangeRef.current, shownRef.current);
    const index = list.indexOf(shownRef.current === "month" ? monthCursorRef.current : cursorRef.current);
    const next = list[index + dir];
    setSnap(true);
    setAnimating(false);
    setSlide(0);
    if (next) applyColumn(next);
  }

  function alignMode(next: TimelineMode) {
    setSelected(null);
    setOpen(null);
    setEditorPos(null);
    setCopied(null);
    hideTip();
    if (next === "month") {
      weekAnchorRef.current = cursorRef.current;
      const key = cursorRef.current.slice(0, 7);
      const ids = fullMonthIds(rangeRef.current);
      const pick = ids.includes(key) ? key : (ids.find((id) => id >= key) ?? ids[ids.length - 1]);
      if (pick) {
        monthCursorRef.current = pick;
        setMonthCursor(pick);
      }
      return;
    }
    const anchor = weekAnchorRef.current;
    if (anchor.startsWith(monthCursorRef.current)) {
      applyCursor(anchor);
      return;
    }
    const inMonth = rangeRef.current.filter((week) => week.startsWith(monthCursorRef.current));
    const pick = inMonth.includes(thisWeek) ? thisWeek : inMonth[0];
    if (pick) applyCursor(pick);
  }

  function switchLayer(next: TimelineLayer) {
    if (next === layerRef.current) return;
    layerRef.current = next;
    setLayer(next);
    hideTip();
    replaceUrl((params) => {
      if (next === "people") params.set("layer", "people");
      else params.delete("layer");
    });
  }

  function switchMode(next: TimelineMode) {
    if (next === mode && fxRef.current === "idle") return;
    if (modeTimer.current) window.clearTimeout(modeTimer.current);
    animatingRef.current = false;
    setAnimating(false);
    setSlide(0);
    setSnap(true);
    hideTip();
    setMode(next);
    viewRef.current = next;
    replaceUrl((params) => {
      if (next === "month") params.set("view", "month");
      else params.delete("view");
    });
    const commit = () => {
      if (next !== shownRef.current) alignMode(next);
      shownRef.current = next;
      setShown(next);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commit();
      fxRef.current = "idle";
      setModeFx("idle");
      return;
    }
    fxRef.current = "out";
    setModeFx("out");
    modeTimer.current = window.setTimeout(() => {
      commit();
      fxRef.current = "in";
      setModeFx("in");
      modeTimer.current = window.setTimeout(() => {
        fxRef.current = "idle";
        setModeFx("idle");
      }, 340);
    }, 230);
  }

  function toggleCollapsed(projectId: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      if (!embedded) sessionStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
      return next;
    });
  }

  function persistCollapsed(next: Set<string>) {
    if (!embedded) sessionStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
    setCollapsed(next);
  }

  const nameOptions = useMemo(
    () => uniqueSorted(rows.map((row) => projectAlphaLabel(row))).map((value) => ({ value, label: value })),
    [rows],
  );
  const clientOptions = useMemo(
    () =>
      uniqueSorted(rows.map((row) => row.clientName || EMPTY)).map((value) => ({ value, label: value })),
    [rows],
  );
  const pmOptions = useMemo(
    () =>
      uniqueSorted(rows.flatMap((row) => (row.pms.length ? row.pms : [EMPTY]))).map((value) => ({
        value,
        label: value,
      })),
    [rows],
  );

  const viewRows = useMemo(() => {
    const filtered = embedded
      ? rows
      : rows.filter((row) => {
          if (statusFilter && !statusFilter.includes(row.projectStatus)) return false;
          if (nameFilter && !nameFilter.includes(projectAlphaLabel(row))) return false;
          if (clientFilter && !clientFilter.includes(row.clientName || EMPTY)) return false;
          if (pmFilter) {
            const names = row.pms.length ? row.pms : [EMPTY];
            if (!names.some((name) => pmFilter.includes(name))) return false;
          }
          return true;
        });
    const copy = [...filtered];
    const dir = (sortKey ? sortDir : "asc") === "desc" ? -1 : 1;
    const byProject = (a: TimelineRow, b: TimelineRow) =>
      projectAlphaLabel(a).localeCompare(projectAlphaLabel(b), "es") || a.name.localeCompare(b.name, "es");
    copy.sort((a, b) => {
      if (effectiveSort === "status") {
        return dir * ((STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) || byProject(a, b));
      }
      if (effectiveSort === "client") {
        return dir * ((a.clientName || EMPTY).localeCompare(b.clientName || EMPTY, "es") || byProject(a, b));
      }
      if (effectiveSort === "pm") {
        return dir * ((a.pms[0] || EMPTY).localeCompare(b.pms[0] || EMPTY, "es") || byProject(a, b));
      }
      return dir * byProject(a, b);
    });
    return copy;
  }, [embedded, rows, statusFilter, nameFilter, clientFilter, pmFilter, effectiveSort, sortKey, sortDir]);

  const groups = useMemo(() => {
    const byProject = new Map<string, ProjectGroup>();
    for (const row of viewRows) {
      const existing = byProject.get(row.projectId);
      if (existing) {
        existing.workstreams.push(row);
        for (const pm of row.pms) {
          if (!existing.pms.includes(pm)) existing.pms.push(pm);
        }
      } else {
        byProject.set(row.projectId, {
          projectId: row.projectId,
          projectCode: row.projectCode,
          projectName: row.projectName,
          projectStatus: row.projectStatus,
          clientName: row.clientName,
          pms: [...row.pms],
          workstreams: [row],
        });
      }
    }
    const list = [...byProject.values()];
    const dir = (sortKey ? sortDir : "asc") === "desc" ? -1 : 1;
    list.sort((a, b) => {
      const byName = projectAlphaLabel(a).localeCompare(projectAlphaLabel(b), "es");
      if (effectiveSort === "client") {
        return dir * ((a.clientName || EMPTY).localeCompare(b.clientName || EMPTY, "es") || byName);
      }
      if (effectiveSort === "status") {
        return dir * ((STATUS_RANK[a.projectStatus] ?? 9) - (STATUS_RANK[b.projectStatus] ?? 9) || byName);
      }
      if (effectiveSort === "pm") {
        return dir * ((a.pms[0] || EMPTY).localeCompare(b.pms[0] || EMPTY, "es") || byName);
      }
      return dir * byName;
    });
    return list;
  }, [viewRows, effectiveSort, sortKey, sortDir]);

  const visibleWorkstreams = useMemo(
    () =>
      groups.flatMap((group) =>
        group.workstreams.length === 1 || !collapsed.has(group.projectId) ? group.workstreams : [],
      ),
    [groups, collapsed],
  );

  useLayoutEffect(() => {
    selectedRef.current = selected;
    overridesRef.current = overrides;
    weeksRef.current = visibleCols.map((col) => col.id);
    rowsRef.current = visibleWorkstreams;
    weekMapRef.current = weekMap;
    rangeRef.current = range;
    cursorRef.current = cursor;
    animatingRef.current = animating;
    viewRef.current = mode;
    shownRef.current = shown;
    monthCursorRef.current = monthCursor;
    fxRef.current = modeFx;
    visibleCountRef.current = visibleCount;
    layerRef.current = layer;
    slideRef.current = beginSlide;
    if (shown === "month" && columns.length > 0 && !columns.some((col) => col.id === monthCursor)) {
      const next = columns.find((col) => col.id >= monthCursor)?.id ?? columns[columns.length - 1].id;
      monthCursorRef.current = next;
      setMonthCursor(next);
    }
  });

  useLayoutEffect(() => {
    if (!snap) return;
    const id = requestAnimationFrame(() => setSnap(false));
    return () => cancelAnimationFrame(id);
  }, [snap]);

  function hrefWith(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("start", cursorRef.current);
    if (viewRef.current === "month") params.set("view", "month");
    else params.delete("view");
    if (layerRef.current === "people") params.set("layer", "people");
    else params.delete("layer");
    mutate(params);
    const q = params.toString();
    return q ? `${pathname}?${q}` : pathname;
  }

  function replaceParams(mutate: (params: URLSearchParams) => void) {
    rememberScroll();
    router.replace(hrefWith(mutate), { scroll: false });
  }

  function setFilter(key: string, values: string[] | null) {
    replaceParams((params) => {
      params.delete(key);
      if (!values || values.length === 0) return;
      for (const value of values) params.append(key, value);
    });
  }

  function toggleStatus(status: string) {
    const current = new Set(statusFilter ?? STATUS_OPTIONS);
    if (current.has(status)) current.delete(status);
    else current.add(status);
    if (current.size === STATUS_OPTIONS.length) {
      setFilter("st", null);
      return;
    }
    const next = STATUS_OPTIONS.filter((value) => current.has(value));
    setFilter("st", next.length ? [...next] : [NONE]);
  }

  function setSort(key: string, dir: SortDir) {
    replaceParams((params) => {
      params.set("sort", key);
      params.set("dir", dir);
    });
  }

  function cellKey(wsId: string, week: string) {
    return `${wsId}:${week}`;
  }

  function lookupTasks(wsId: string, week: string) {
    return overrides[cellKey(wsId, week)] ?? weekMap[wsId]?.[week] ?? [];
  }

  function cellTasks(wsId: string, week: string) {
    return overridesRef.current[cellKey(wsId, week)] ?? weekMapRef.current[wsId]?.[week] ?? [];
  }

  function saveCell(wsId: string, week: string, ids: string[]) {
    const nextTasks = ids
      .map((id) => tasks.find((task) => task.id === id))
      .filter(Boolean) as TimelineTask[];
    setOverrides((prev) => ({ ...prev, [cellKey(wsId, week)]: nextTasks }));
    startTransition(() => {
      void setWeekTasks(wsId, week, ids);
    });
  }

  function toggle(wsId: string, week: string, current: TimelineTask[], taskId: string) {
    const ids = current.map((t) => t.id);
    const next = ids.includes(taskId) ? ids.filter((id) => id !== taskId) : [...ids, taskId];
    saveCell(wsId, week, next);
  }

  function copySelected() {
    const cell = selectedRef.current;
    if (!cell) return;
    const [spanYear, spanMonth] = cell.focus.split("-").map(Number);
    const span = cell.focus.length === 7 ? mondaysOfMonth(spanYear, spanMonth) : [cell.focus];
    const ids = [...new Set(span.flatMap((week) => cellTasks(cell.ws, week).map((task) => task.id)))];
    clipRef.current = ids;
    setCopied({ ws: cell.ws, week: cell.focus });
    const names = ids
      .map((id) => tasks.find((task) => task.id === id)?.name)
      .filter(Boolean)
      .join(", ");
    void navigator.clipboard.writeText(names).catch(() => undefined);
  }

  function pasteSelected() {
    const cell = selectedRef.current;
    if (!cell || !canWrite || shownRef.current !== "week") return;
    const ids = clipRef.current;
    void navigator.clipboard
      .readText()
      .then((raw) => {
        const text = raw.trim();
        if (!text) {
          saveCell(cell.ws, cell.focus, ids);
          return;
        }
        const fromNames = text
          .split(/[,;\n]+/)
          .map((name) => name.trim())
          .filter(Boolean)
          .map((name) => tasks.find((task) => task.name.toLowerCase() === name.toLowerCase())?.id)
          .filter(Boolean) as string[];
        saveCell(cell.ws, cell.focus, fromNames.length ? fromNames : ids);
      })
      .catch(() => {
        saveCell(cell.ws, cell.focus, ids);
      });
  }

  function focusCell(ws: string, week: string) {
    const next = { ws, anchor: week, focus: week };
    selectedRef.current = next;
    setSelected(next);
    setOpen(null);
    setEditorPos(null);
    hideTip();
    requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>(`[data-tl-cell="${ws}::${week}"]`)?.focus();
    });
  }

  function moveSelected(dRow: number, dCol: number, extend = false) {
    const cell = selectedRef.current;
    const rowList = rowsRef.current;
    const weekList = weeksRef.current;
    if (!cell || !rowList.length || !weekList.length) return;
    const r = rowList.findIndex((row) => row.id === cell.ws);
    const c = weekList.indexOf(cell.focus);
    if (r < 0 || c < 0) return;
    const nextR = Math.max(0, Math.min(rowList.length - 1, r + dRow));
    const nextWs = rowList[nextR].id;
    let nextWeek: string;
    if (dCol !== 0 && (c + dCol < 0 || c + dCol >= weekList.length)) {
      if (animatingRef.current || fxRef.current !== "idle") return;
      const all = columnIds(rangeRef.current, shownRef.current);
      const target = all[all.indexOf(cell.focus) + dCol];
      if (!target) return;
      beginSlide(dCol > 0 ? 1 : -1);
      nextWeek = target;
    } else {
      nextWeek = weekList[Math.max(0, Math.min(weekList.length - 1, c + dCol))];
    }
    if (extend && dRow === 0 && nextWs === cell.ws) {
      const next = { ...cell, focus: nextWeek };
      selectedRef.current = next;
      setSelected(next);
      setOpen(null);
      setEditorPos(null);
      hideTip();
      return;
    }
    focusCell(nextWs, nextWeek);
  }

  function clearSelected(moveLeft: boolean) {
    const cell = selectedRef.current;
    if (!cell || !canWrite || shownRef.current !== "week") return;
    const span = weeksBetween(cell.anchor, cell.focus, rangeRef.current);
    for (const week of span) saveCell(cell.ws, week, []);
    if (moveLeft && span.length === 1) moveSelected(0, -1);
  }

  function planMove(delta: number) {
    const cell = selectedRef.current;
    if (!cell || shownRef.current !== "week") return null;
    const from = weeksBetween(cell.anchor, cell.focus, rangeRef.current);
    if (from.length < 2) return null;
    const fromSet = new Set(from);
    const steps = from.map((week) => ({
      from: week,
      to: shiftWeek(week, delta),
      tasks: cellTasks(cell.ws, week),
    }));
    const conflicts = steps
      .filter((step) => !fromSet.has(step.to))
      .map((step) => ({
        week: step.to,
        names: cellTasks(cell.ws, step.to).map((task) => task.name),
      }))
      .filter((item) => item.names.length > 0);
    return { ws: cell.ws, steps, conflicts };
  }

  function applyMove(delta: number) {
    const plan = planMove(delta);
    const cell = selectedRef.current;
    if (!plan || !cell) return;
    const finalTasks = new Map<string, TimelineTask[]>();
    for (const step of plan.steps) finalTasks.set(step.to, step.tasks);
    for (const step of plan.steps) if (!finalTasks.has(step.from)) finalTasks.set(step.from, []);
    setOverrides((prev) => {
      const next = { ...prev };
      for (const [week, list] of finalTasks) next[cellKey(plan.ws, week)] = list;
      overridesRef.current = next;
      return next;
    });
    startTransition(() => {
      for (const [week, list] of finalTasks) void setWeekTasks(plan.ws, week, list.map((task) => task.id));
    });
    const next = {
      ws: cell.ws,
      anchor: shiftWeek(cell.anchor, delta),
      focus: shiftWeek(cell.focus, delta),
    };
    selectedRef.current = next;
    setSelected(next);
    setMoveAsk(null);
    setOpen(null);
    setEditorPos(null);
    const visible = new Set(weeksRef.current);
    const moved = weeksBetween(next.anchor, next.focus, rangeRef.current);
    if (moved.some((week) => !visible.has(week))) {
      if (Math.abs(delta) <= 1) beginSlide(delta > 0 ? 1 : -1);
      else {
        const list = columnIds(rangeRef.current, "week");
        const count = visibleCountRef.current;
        const edge = delta > 0 ? moved[moved.length - 1] : moved[0];
        const index = list.indexOf(edge);
        if (index >= 0) {
          const start = delta > 0 ? Math.max(0, index - count + 1) : index;
          const id = list[start];
          if (id) applyColumn(id);
        }
      }
    }
  }

  function requestMove(delta: number) {
    if (!canWrite) return;
    const plan = planMove(delta);
    if (!plan) return;
    if (plan.conflicts.length) {
      setMoveAsk({ delta, conflicts: plan.conflicts });
      return;
    }
    applyMove(delta);
  }

  function beginPaint(event: React.PointerEvent<HTMLButtonElement>, ws: string, week: string) {
    if (event.button !== 0 || shown !== "week" || event.shiftKey) return;
    paintRef.current = { ws, anchor: week, dragged: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePaint(event: React.PointerEvent<HTMLButtonElement>) {
    const paint = paintRef.current;
    if (!paint) return;
    const node = document.elementFromPoint(event.clientX, event.clientY);
    const cell = node instanceof Element ? node.closest("[data-tl-cell]") : null;
    const raw = cell?.getAttribute("data-tl-cell");
    if (!raw) return;
    const split = raw.indexOf("::");
    if (split < 0) return;
    const ws = raw.slice(0, split);
    const week = raw.slice(split + 2);
    if (ws !== paint.ws) return;
    if (!paint.dragged && week === paint.anchor) return;
    if (!paint.dragged) {
      paint.dragged = true;
      setPainting(true);
      hideTip();
      setOpen(null);
      setEditorPos(null);
    }
    const next = { ws: paint.ws, anchor: paint.anchor, focus: week };
    if (selectedRef.current?.ws === next.ws && selectedRef.current.anchor === next.anchor && selectedRef.current.focus === next.focus) {
      return;
    }
    selectedRef.current = next;
    setSelected(next);
  }

  function endPaint() {
    if (paintRef.current?.dragged) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
    paintRef.current = null;
    setPainting(false);
  }

  function beginMoveDrag(event: React.PointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    event.preventDefault();
    const wrap = event.currentTarget.parentElement?.querySelector("[data-tl-wrap]");
    const width = wrap instanceof HTMLElement ? wrap.getBoundingClientRect().width : 72;
    moveDragRef.current = { x: event.clientX, width: width || 72, delta: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragPx(0);
    setDragCols(0);
  }

  function moveMoveDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = moveDragRef.current;
    if (!drag) return;
    const px = event.clientX - drag.x;
    const cols = Math.round(px / drag.width);
    setDragPx(px);
    if (cols !== drag.delta) {
      drag.delta = cols;
      setDragCols(cols);
    }
  }

  function endMoveDrag() {
    const drag = moveDragRef.current;
    moveDragRef.current = null;
    const delta = drag?.delta ?? 0;
    setDragPx(0);
    setDragCols(0);
    if (delta) requestMove(delta);
  }

  function hideTip() {
    if (tipTimer.current) window.clearTimeout(tipTimer.current);
    tipTimer.current = null;
    setTip(null);
  }

  function scheduleTip(rowId: string, week: string, el: HTMLElement) {
    hideTip();
    if (open) return;
    tipTimer.current = window.setTimeout(() => {
      const r = el.getBoundingClientRect();
      const place: "left" | "right" = window.innerWidth - r.right > 240 ? "right" : "left";
      const tipH = 180;
      const midY = r.top + r.height / 2;
      let vPlace: "center" | "above" | "below" = "center";
      let top = midY;
      if (midY + tipH / 2 > window.innerHeight - 8) {
        vPlace = "above";
        top = r.top - 8;
      } else if (midY - tipH / 2 < 8) {
        vPlace = "below";
        top = r.bottom + 8;
      }
      setTip({
        rowId,
        week,
        top,
        left: place === "right" ? r.right + 8 : r.left - 8,
        place,
        vPlace,
      });
    }, 1000);
  }

  useEffect(() => {
    function typingInField() {
      const el = document.activeElement;
      if (!(el instanceof HTMLElement)) return false;
      return Boolean(el.closest("input:not([type=checkbox]), textarea, select"));
    }

    function onKey(event: KeyboardEvent) {
      if (typingInField()) return;
      if (event.key === "Escape") {
        setMoveAsk(null);
        setOpen(null);
        setEditorPos(null);
        hideTip();
        return;
      }

      const copyPaste = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
      if (copyPaste) {
        if (event.key === "c" || event.key === "C") {
          if (!selectedRef.current) return;
          event.preventDefault();
          copySelected();
        }
        if ((event.key === "v" || event.key === "V") && canWrite && shownRef.current === "week") {
          if (!selectedRef.current) return;
          event.preventDefault();
          pasteSelected();
        }
        return;
      }

      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")
      ) {
        event.preventDefault();
        requestMoveRef.current(event.key === "ArrowLeft" ? -1 : 1);
        return;
      }

      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (!selectedRef.current) return;

      if (event.key === "Delete" && canWrite) {
        event.preventDefault();
        clearSelected(false);
        return;
      }
      if (event.key === "Backspace" && canWrite) {
        event.preventDefault();
        clearSelected(true);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveSelected(0, -1, event.shiftKey);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        moveSelected(0, 1, event.shiftKey);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        moveSelected(-1, 0);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        moveSelected(1, 0);
      }
    }

    requestMoveRef.current = requestMove;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canWrite, tasks]);

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      const el = event.target as HTMLElement;
      if (el.closest("[data-tl-editor]") || el.closest("[data-tl-cell]")) return;
      setOpen(null);
      setEditorPos(null);
    }
    function onScroll() {
      setOpen(null);
      setEditorPos(null);
    }
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(
    () => () => {
      hideTip();
      if (modeTimer.current) window.clearTimeout(modeTimer.current);
    },
    [],
  );

  const tipRow = tip ? viewRows.find((row) => row.id === tip.rowId) : null;
  const tipCol = tip ? columns.find((col) => col.id === tip.week) : null;
  const tipLines =
    tipRow && tipCol
      ? cellTipLines(tipCol.weeks, tipRow.staff ?? [], (week) => lookupTasks(tipRow.id, week))
      : [];
  const tipHasTasks = tipLines.length > 0;
  const openTasks = open ? lookupTasks(open.ws, open.week) : [];
  const selectedWeeks = selected ? weeksBetween(selected.anchor, selected.focus, range) : [];
  const pinFrom = offsetCols - slide;
  const previewIds =
    dragCols !== 0 && selected ? new Set(selectedWeeks.map((week) => shiftWeek(week, dragCols))) : null;
  const selectedIds = new Set(selectedWeeks);

  function sourcePills(
    sources: { tasks: (week: string) => TimelineTask[]; staff: TimelineStaff[] }[],
    weeks: string[],
  ) {
    if (layer === "people") return peopleColumn(weeks, sources);
    return taskPills(weeks, sources);
  }

  function trackBars(sources: { tasks: (week: string) => TimelineTask[]; staff: TimelineStaff[] }[]) {
    return barsFromColumns(trackCols.map((col) => sourcePills(sources, col.weeks)));
  }

  function spanOf(ids: Set<string> | null, onlyVisible = false) {
    if (!ids) return null;
    const visible = new Set(visibleCols.map((col) => col.id));
    const indexes = trackCols
      .map((col, index) => (ids.has(col.id) && (!onlyVisible || visible.has(col.id)) ? index : -1))
      .filter((index) => index >= 0);
    if (!indexes.length) return null;
    return { start: indexes[0], span: indexes[indexes.length - 1] - indexes[0] + 1 };
  }

  const vars = compact
    ? {
        "--tl-status": "2.5rem",
        "--tl-name": "10.5rem",
        "--tl-client": "6rem",
        "--tl-pm": "5rem",
      }
    : {
        "--tl-status": "2.75rem",
        "--tl-name": "16rem",
        "--tl-client": "8.5rem",
        "--tl-pm": "7rem",
      };
  const sticky = {
    status: { width: "var(--tl-status)", maxWidth: "var(--tl-status)" },
    client: {
      left: "var(--tl-status)",
      width: "var(--tl-client)",
      maxWidth: "var(--tl-client)",
    },
    name: {
      left: "calc(var(--tl-status) + var(--tl-client))",
      width: "var(--tl-name)",
      maxWidth: "var(--tl-name)",
    },
    pm: {
      left: "calc(var(--tl-status) + var(--tl-client) + var(--tl-name))",
      width: "var(--tl-pm)",
      maxWidth: "var(--tl-pm)",
    },
  };

  return (
    <div ref={rootRef} className="w-full" style={vars as CSSProperties}>
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {embedded ? null : (
        <FilterBar
          fields={[
            { key: "cl", label: t.timeline.client, options: clientOptions },
            { key: "ws", label: t.timeline.project, options: nameOptions },
            { key: "pm", label: t.timeline.pms, options: pmOptions },
          ]}
          aside={
            <span role="group" aria-label={t.status.aria} className="inline-flex flex-wrap items-center gap-1.5">
              {STATUS_OPTIONS.map((status) => {
                const on = statusFilter === null || statusFilter.includes(status);
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleStatus(status)}
                    className={`rounded-full border px-2.5 py-0.5 text-sm ${
                      on ? "border-cyan bg-paper text-navy" : "border-line bg-paper text-muted"
                    }`}
                  >
                    {statusText(status, t.status)}
                  </button>
                );
              })}
            </span>
          }
          values={{ ws: nameFilter, cl: clientFilter, pm: pmFilter }}
          onChange={setFilter}
        />
        )}
        <span className="text-muted">{t.timeline.projects}</span>
        <button
          type="button"
          className="text-cyan hover:underline"
          onClick={() => persistCollapsed(new Set())}
        >
          {t.common.openAll}
        </button>
        <span className="text-line">·</span>
        <button
          type="button"
          className="text-cyan hover:underline"
          onClick={() =>
            persistCollapsed(
              new Set(groups.filter((group) => group.workstreams.length > 1).map((group) => group.projectId)),
            )
          }
        >
          {t.common.closeAll}
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t.timeline.content} className="relative grid grid-cols-2 rounded-full border border-line bg-paper p-0.5 text-sm font-medium">
            <span
              aria-hidden
              className="absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-0.125rem)] rounded-full bg-navy transition-transform duration-300 ease-[cubic-bezier(0.22,0.8,0.3,1)]"
              style={{ transform: layer === "people" ? "translateX(100%)" : "translateX(0)" }}
            />
            <button
              type="button"
              aria-pressed={layer === "tasks"}
              onClick={() => switchLayer("tasks")}
              className={`relative z-10 rounded-full px-3 py-1 transition-colors duration-300 ${layer === "tasks" ? "text-white" : "text-muted hover:text-navy"}`}
            >
              {t.timeline.tasks}
            </button>
            <button
              type="button"
              aria-pressed={layer === "people"}
              onClick={() => switchLayer("people")}
              className={`relative z-10 rounded-full px-3 py-1 transition-colors duration-300 ${layer === "people" ? "text-white" : "text-muted hover:text-navy"}`}
            >
              {t.timeline.people}
            </button>
          </div>
          <div role="group" aria-label={t.timeline.view} className="relative grid grid-cols-2 rounded-full border border-line bg-paper p-0.5 text-sm font-medium">
          <span
            aria-hidden
            className="absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-0.125rem)] rounded-full bg-navy transition-transform duration-300 ease-[cubic-bezier(0.22,0.8,0.3,1)]"
            style={{ transform: mode === "month" ? "translateX(100%)" : "translateX(0)" }}
          />
          <button
            type="button"
            aria-pressed={mode === "week"}
            onClick={() => switchMode("week")}
            className={`relative z-10 rounded-full px-3 py-1 transition-colors duration-300 ${mode === "week" ? "text-white" : "text-muted hover:text-navy"}`}
          >
            {t.timeline.week}
          </button>
          <button
            type="button"
            aria-pressed={mode === "month"}
            onClick={() => switchMode("month")}
            className={`relative z-10 rounded-full px-3 py-1 transition-colors duration-300 ${mode === "month" ? "text-white" : "text-muted hover:text-navy"}`}
          >
            {t.timeline.month}
          </button>
          </div>
        </div>
      </div>
      <div ref={scrollerRef} className="-mx-1 overflow-x-auto overflow-y-clip">
      <table className={`w-full table-fixed border-collapse text-sm ${compact ? "" : "min-w-[72rem]"}`}>
        <thead>
          <tr>
            <th
              className="sticky left-0 top-16 z-50 border-b border-line bg-paper px-1 py-2.5 shadow-[1px_0_0_0_var(--line)]"
              style={sticky.status}
            >
              <TimelineColumnHeader
                label=""
                align="center"
                sortKey="status"
                currentSort={currentSort}
                onSort={setSort}
              />
            </th>
            <th
              className="sticky top-16 z-50 border-b border-line bg-paper px-2 py-2.5 shadow-[1px_0_0_0_var(--line)]"
              style={sticky.client}
            >
              <TimelineColumnHeader
                label={t.timeline.client}
                sortKey="client"
                currentSort={currentSort}
                onSort={setSort}
              />
            </th>
            <th
              className="sticky top-16 z-50 border-b border-line bg-paper px-2 py-2.5 shadow-[1px_0_0_0_var(--line)]"
              style={sticky.name}
            >
              <TimelineColumnHeader
                label={t.timeline.project}
                sortKey="name"
                currentSort={currentSort}
                onSort={setSort}
              />
            </th>
            <th
              className="sticky top-16 z-50 border-b border-line bg-paper px-2 py-2.5 shadow-[1px_0_0_0_var(--line)]"
              style={sticky.pm}
            >
              <TimelineColumnHeader
                label={t.timeline.pms}
                sortKey="pm"
                currentSort={currentSort}
                onSort={setSort}
              />
            </th>
            <th className="sticky top-16 z-40 w-8 border-b border-line bg-paper p-0">
              <span className="invisible">
                <AngleIcon direction="left" />
              </span>
              <button type="button" onClick={() => beginSlide(-1)} className="absolute inset-0 flex items-center justify-center text-navy hover:text-cyan" aria-label={shown === "month" ? t.common.prevMonth : t.common.prevWeek}>
                <AngleIcon direction="left" />
              </button>
            </th>
            <th className="sticky top-16 z-40 border-b border-line bg-paper p-0">
              <div className="invisible flex flex-col items-center px-1 py-2.5 font-medium" aria-hidden>
                00/00
                <div className="text-xs font-normal">{t.common.today}</div>
              </div>
              <div className="absolute inset-0 overflow-hidden">
                <div className={`h-full ${fxClass}`}>
                  <div className={trackClass} style={trackStyle} onTransitionEnd={finishSlide}>
                    {trackCols.map((col) => (
                      <div
                        key={col.id}
                        className={`flex h-full min-w-0 shrink-0 flex-col items-center justify-center px-1 text-center font-medium capitalize ${
                          col.current ? "bg-[#ABE2FF] text-cyan" : col.tint ? "bg-canvas text-ink" : "bg-paper text-muted"
                        }`}
                        style={{
                          width: colWidth,
                          boxShadow: open?.week === col.id ? "inset 0 -3px 0 #e4e4e4" : undefined,
                        }}
                      >
                        {col.label}
                        {col.current ? <div className="text-xs font-normal normal-case">{t.common.today}</div> : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </th>
            <th className="sticky top-16 z-40 w-8 border-b border-line bg-paper p-0">
              <span className="invisible">
                <AngleIcon direction="right" />
              </span>
              <button type="button" onClick={() => beginSlide(1)} className="absolute inset-0 flex items-center justify-center text-navy hover:text-cyan" aria-label={shown === "month" ? t.common.nextMonth : t.common.nextWeek}>
                <AngleIcon direction="right" />
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-muted">
                {embedded ? t.timeline.emptyProject : t.timeline.emptyFilters}
              </td>
            </tr>
          ) : (
            groups.flatMap((group) => {
              const solo = group.workstreams.length === 1;
              const openGroup = solo || !collapsed.has(group.projectId);
              const groupSources = group.workstreams.map((row) => ({
                tasks: (week: string) => lookupTasks(row.id, week),
                staff: row.staff ?? [],
              }));
              const groupBars = openGroup ? [] : trackBars(groupSources);
              const groupHeight = trackMin(groupBars);
              const header = solo ? null : (
                <tr key={`p-${group.projectId}`} className="border-t border-line bg-paper">
                  <td
                    className="sticky left-0 z-10 overflow-hidden bg-paper px-1 py-2 text-center shadow-[1px_0_0_0_var(--line)]"
                    style={sticky.status}
                  >
                    <StatusGlyph status={group.projectStatus} />
                  </td>
                  <td
                    className="sticky z-10 max-w-0 overflow-hidden bg-paper px-2 py-2 shadow-[1px_0_0_0_var(--line)]"
                    style={sticky.client}
                  >
                    <MarqueeText text={group.clientName || EMPTY} className="text-navy" />
                  </td>
                  <td
                    className="sticky z-10 max-w-0 overflow-hidden bg-paper px-2 py-2 shadow-[1px_0_0_0_var(--line)]"
                    style={sticky.name}
                  >
                    <div className="flex w-full min-w-0 items-start gap-1.5 text-left">
                      <button
                        type="button"
                        aria-expanded={openGroup}
                        aria-label={`${openGroup ? "Cerrar" : "Abrir"} ${projectAlphaLabel(group)}`}
                        onClick={() => toggleCollapsed(group.projectId)}
                        className="mt-1 shrink-0 text-muted hover:text-navy"
                      >
                        <AngleIcon direction={openGroup ? "down" : "right"} />
                      </button>
                      <span className="min-w-0 flex-1">
                        <MarqueeText
                          href={projectPath({ id: group.projectId, code: group.projectCode })}
                          text={projectAlphaLabel(group)}
                          className="text-base font-medium text-ink hover:text-cyan"
                        />
                        <div className="truncate text-muted">
                          {group.projectName && group.projectCode ? (
                            <>
                              {group.projectCode}
                              {" · "}
                            </>
                          ) : null}
                          {group.workstreams.length}{" "}
                          {group.workstreams.length === 1 ? "workstream" : "workstreams"}
                        </div>
                      </span>
                    </div>
                  </td>
                  <td
                    className="sticky z-10 max-w-0 overflow-hidden bg-paper px-2 py-2 shadow-[1px_0_0_0_var(--line)]"
                    style={sticky.pm}
                  >
                    <MarqueeText text={group.pms.join(", ") || EMPTY} className="text-navy" />
                  </td>
                  <td className="bg-paper" />
                  <td className="h-px bg-paper p-0">
                    <div className="h-full overflow-hidden">
                      <div className={`h-full ${fxClass}`}>
                        <div className={trackClass} style={trackStyle}>
                          {trackCols.map((col, index) => {
                            const covered = groupBars.some((bar) => index >= bar.start && index < bar.start + bar.span);
                            const colHot = open?.week === col.id;
                            return (
                              <div
                                key={col.id}
                                className={`flex h-full min-w-0 shrink-0 flex-col justify-center px-0.5 py-1 ${weekBg(false, colHot, col.current)}`}
                                style={{ width: colWidth, minHeight: openGroup ? undefined : groupHeight }}
                              >
                                {openGroup ? <div className="min-h-8" /> : covered ? null : <span className="px-1 text-line">·</span>}
                              </div>
                            );
                          })}
                          {openGroup ? null : (
                            <WeekBars bars={groupBars} count={trackCols.length} pinFrom={pinFrom} pinCount={visibleCount} />
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="bg-paper" />
                </tr>
              );
              const body = openGroup
                ? group.workstreams.map((row) => {
                  const nested = !solo;
                  const rowHot = open?.ws === row.id;
                  const tone = rowBg(nested, rowHot);
                  const rowBars = trackBars([
                    { tasks: (week: string) => lookupTasks(row.id, week), staff: row.staff ?? [] },
                  ]);
                  const rowHeight = trackMin(rowBars);
                  const selection = selected?.ws === row.id ? spanOf(selectedIds) : null;
                  const handleBox = selected?.ws === row.id ? spanOf(selectedIds, true) : null;
                  const preview = selected?.ws === row.id ? spanOf(previewIds) : null;
                  const showHandle = Boolean(
                    canWrite && shown === "week" && !painting && selected?.ws === row.id && selectedWeeks.length > 1 && handleBox,
                  );
                  return (
                  <tr key={row.id} className={`border-t border-line ${tone}`}>
                    <td
                      className={`sticky left-0 z-10 overflow-hidden px-1 py-2 text-center shadow-[1px_0_0_0_var(--line)] ${tone}`}
                      style={sticky.status}
                    >
                      <StatusGlyph status={row.status} />
                    </td>
                    <td
                      className={`sticky z-10 max-w-0 overflow-hidden px-2 py-2 shadow-[1px_0_0_0_var(--line)] ${tone}`}
                      style={sticky.client}
                    >
                      <MarqueeText text={row.clientName || EMPTY} className="text-navy" />
                    </td>
                    <td
                      className={`sticky z-10 max-w-0 overflow-hidden px-2 py-2 shadow-[1px_0_0_0_var(--line)] ${tone}`}
                      style={sticky.name}
                    >
                      <div className={solo ? "flex w-full min-w-0 items-start gap-1.5" : "ml-3 border-l-2 border-line pl-5"}>
                        {solo ? (
                          <>
                            <span className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
                            <span className="min-w-0 flex-1">
                              <MarqueeText
                                href={projectPath({ id: row.projectId, code: row.projectCode })}
                                text={projectAlphaLabel(row)}
                                className="text-base font-medium text-ink hover:text-cyan"
                              />
                              {row.name !== projectAlphaLabel(row) || (row.projectName && row.projectCode) ? (
                                <div className="truncate text-muted">
                                  {row.name !== projectAlphaLabel(row) ? (
                                    <a
                                      href={projectPath({ id: row.projectId, code: row.projectCode })}
                                      className="hover:text-cyan hover:underline"
                                    >
                                      {row.name}
                                    </a>
                                  ) : null}
                                  {row.projectName && row.projectCode ? (
                                    <span>
                                      {row.name !== projectAlphaLabel(row) ? " · " : null}
                                      {row.projectCode}
                                    </span>
                                  ) : null}
                                </div>
                              ) : null}
                            </span>
                          </>
                        ) : (
                          <MarqueeText
                            href={`/workstreams/${row.id}`}
                            text={row.name}
                            className="text-base font-medium text-ink hover:text-cyan"
                          />
                        )}
                      </div>
                    </td>
                    <td
                      className={`sticky z-10 max-w-0 overflow-hidden px-2 py-2 shadow-[1px_0_0_0_var(--line)] ${tone}`}
                      style={sticky.pm}
                    >
                      <MarqueeText text={row.pms.join(", ") || EMPTY} className="text-navy" />
                    </td>
                    <td className={tone} />
                    <td className={`h-px p-0 ${tone}`}>
                      <div className="h-full overflow-hidden">
                        <div className={`h-full ${fxClass}`}>
                          <div className={trackClass} style={trackStyle}>
                            {trackCols.map((col, index) => {
                              const covered = rowBars.some((bar) => index >= bar.start && index < bar.start + bar.span);
                              const isOpen = shown === "week" && open?.ws === row.id && open.week === col.id;
                              const chosen = selected?.ws === row.id && selectedWeeks.includes(col.id);
                              const inPreview = selected?.ws === row.id && previewIds?.has(col.id);
                              return (
                                <div
                                  key={col.id}
                                  data-tl-wrap
                                  className={`flex h-full min-w-0 shrink-0 flex-col px-0.5 py-1 ${weekBg(nested, rowHot || open?.week === col.id, col.current)}`}
                                  style={{ width: colWidth, minHeight: rowHeight }}
                                >
                                  <button
                                    type="button"
                                    data-tl-cell={`${row.id}::${col.id}`}
                                    onMouseEnter={(event) => scheduleTip(row.id, col.id, event.currentTarget)}
                                    onMouseLeave={hideTip}
                                    onPointerDown={(event) => beginPaint(event, row.id, col.id)}
                                    onPointerMove={movePaint}
                                    onPointerUp={endPaint}
                                    onPointerCancel={endPaint}
                                    onClick={(event) => {
                                      if (suppressClick.current) {
                                        suppressClick.current = false;
                                        return;
                                      }
                                      hideTip();
                                      if (event.shiftKey && selectedRef.current?.ws === row.id && shown === "week") {
                                        const next = { ...selectedRef.current, focus: col.id };
                                        selectedRef.current = next;
                                        setSelected(next);
                                        setOpen(null);
                                        setEditorPos(null);
                                        return;
                                      }
                                      const next = { ws: row.id, anchor: col.id, focus: col.id };
                                      selectedRef.current = next;
                                      setSelected(next);
                                      if (shown !== "week" || !canWrite) return;
                                      if (isOpen) {
                                        setOpen(null);
                                        setEditorPos(null);
                                        return;
                                      }
                                      const r = event.currentTarget.getBoundingClientRect();
                                      const left = window.innerWidth - r.left < 220 ? Math.max(8, r.right - 208) : r.left;
                                      const spaceBelow = window.innerHeight - r.bottom - 8;
                                      const spaceAbove = r.top - 8;
                                      const editorH = 224;
                                      if (spaceBelow >= Math.min(editorH, 160) || spaceBelow >= spaceAbove) {
                                        setEditorPos({
                                          top: r.bottom + 4,
                                          left,
                                          maxHeight: Math.min(editorH, Math.max(120, spaceBelow)),
                                        });
                                      } else {
                                        setEditorPos({
                                          bottom: window.innerHeight - r.top + 4,
                                          left,
                                          maxHeight: Math.min(editorH, Math.max(120, spaceAbove)),
                                        });
                                      }
                                      setOpen({ ws: row.id, week: col.id });
                                    }}
                                    className={`flex h-full min-h-10 w-full min-w-0 flex-1 select-none flex-col gap-0.5 rounded-lg border px-1 py-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${
                                      isOpen || chosen
                                        ? copied?.ws === row.id && copied.week === col.id && !isOpen && selectedWeeks.length === 1
                                          ? "border-dashed border-cyan"
                                          : "border-cyan"
                                        : inPreview
                                          ? "border-dashed border-cyan"
                                          : copied?.ws === row.id && copied.week === col.id
                                            ? "border-dashed border-cyan/60"
                                            : "border-transparent hover:border-line"
                                    }`}
                                  >
                                    {covered ? null : <span className="text-line">·</span>}
                                  </button>
                                </div>
                              );
                            })}
                            <WeekBars bars={rowBars} count={trackCols.length} pinFrom={pinFrom} pinCount={visibleCount} />
                            {selection && shown === "week" && selectedWeeks.length > 1 ? (
                              <div
                                className="pointer-events-none absolute bottom-1 top-1 z-20 rounded-lg ring-2 ring-cyan"
                                style={{
                                  left: `calc(${(selection.start * 100) / trackCols.length}% + 2px)`,
                                  width: `calc(${(selection.span * 100) / trackCols.length}% - 4px)`,
                                }}
                              />
                            ) : null}
                            {preview && shown === "week" && dragCols !== 0 ? (
                              <div
                                className="pointer-events-none absolute bottom-1 top-1 z-20 rounded-lg border-2 border-dashed border-cyan"
                                style={{
                                  left: `calc(${(preview.start * 100) / trackCols.length}% + 2px)`,
                                  width: `calc(${(preview.span * 100) / trackCols.length}% - 4px)`,
                                }}
                              />
                            ) : null}
                            {showHandle && handleBox ? (
                              <button
                                type="button"
                                data-tl-handle
                                aria-label={t.timeline.move}
                                title={t.timeline.drag}
                                className="absolute z-30 flex h-5 w-5 cursor-ew-resize items-center justify-center"
                                style={{
                                  left: `calc(${((handleBox.start + handleBox.span) * 100) / trackCols.length}% - 18px)`,
                                  bottom: 2,
                                  transform: dragPx ? `translateX(${dragPx}px)` : undefined,
                                }}
                                onPointerDown={beginMoveDrag}
                                onPointerMove={moveMoveDrag}
                                onPointerUp={endMoveDrag}
                                onPointerCancel={endMoveDrag}
                              >
                                <span className="h-2.5 w-2.5 rounded-full border-2 border-paper bg-cyan shadow" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={tone} />
                  </tr>
                  );
                })
                : [];
              if (!header) return body;
              if (!openGroup) return [header];
              return [header, ...body];
            })
          )}
        </tbody>
      </table>
      </div>
      {tip && tipRow
        ? createPortal(
            <div
              className="pointer-events-none fixed z-[110] max-w-xs rounded-2xl border border-line bg-paper px-3 py-2 text-sm text-ink"
              style={{
                top: tip.top,
                left: tip.left,
                transform: [
                  tip.place === "right" ? "translateX(0)" : "translateX(-100%)",
                  tip.vPlace === "center" ? "translateY(-50%)" : tip.vPlace === "above" ? "translateY(-100%)" : "translateY(0)",
                ].join(" "),
              }}
            >
              <div className="font-medium">
                {[tipRow.clientName, projectAlphaLabel(tipRow)].filter(Boolean).join(" - ")}
              </div>
              {tipHasTasks ? (
                <ul className="mt-1 space-y-0.5">
                  {tipLines.map((line) =>
                    line.person ? (
                      <li key={line.key}>
                        {line.person} ({line.detail})
                      </li>
                    ) : (
                      <li key={line.key}>
                        * {line.detail} <span className="text-muted">(Nadie asignado a esta tarea)</span>
                      </li>
                    ),
                  )}
                </ul>
              ) : (
                <div className="mt-1 text-muted">
                  {shown === "month" ? "Sin etapas este mes" : "Sin etapas esta semana"}
                </div>
              )}
              {shown === "month" && canWrite ? (
                <div className="mt-2 text-muted">{t.timeline.editInWeek}</div>
              ) : null}
            </div>,
            document.body,
          )
        : null}
      {open && editorPos
        ? createPortal(
            <div
              data-tl-editor
              className="fixed z-[120] w-52 overflow-auto rounded-2xl border border-line bg-paper p-3"
              style={{
                top: editorPos.top,
                bottom: editorPos.bottom,
                left: editorPos.left,
                maxHeight: editorPos.maxHeight,
              }}
            >
              {tasks.map((task) => {
                const checked = openTasks.some((t) => t.id === task.id);
                return (
                  <label key={task.id} className="flex items-center gap-2 py-1.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(open.ws, open.week, openTasks, task.id)}
                    />
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: task.color }} />
                    <span className="text-navy">{task.name}</span>
                  </label>
                );
              })}
              <div className="pt-2 text-muted">{openTasks.length} seleccionadas</div>
            </div>,
            document.body,
          )
        : null}
      {moveAsk
        ? createPortal(
            <div
              className="fixed inset-0 z-[130] grid place-items-center bg-navy/40 p-4"
              onClick={() => setMoveAsk(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="tl-move-title"
                className="w-full max-w-sm rounded-2xl border border-line bg-paper p-5 shadow-lg"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="tl-move-title" className="text-base font-medium text-ink">
                  {moveAsk.conflicts.length === 1
                    ? fill(t.timeline.overwriteOne, { week: formatWeekLabel(moveAsk.conflicts[0].week) })
                    : t.timeline.overwriteMany}
                </h2>
                <ul className="mt-2 space-y-1 text-sm text-navy">
                  {moveAsk.conflicts.map((conflict) => (
                    <li key={conflict.week}>
                      {formatWeekLabel(conflict.week)}: {conflict.names.join(", ")}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setMoveAsk(null)}>
                    {t.common.cancel}
                  </Button>
                  <Button onClick={() => applyMove(moveAsk.delta)}>{t.timeline.overwrite}</Button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
