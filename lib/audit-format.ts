import { auditEs } from "@/lib/i18n/dict/audit-es";
import { fill } from "@/lib/i18n/fill";
import type { Dictionary } from "@/lib/i18n/types";

export type AuditCopy = Dictionary["audit"];

let phrases: AuditCopy = auditEs;

function usingPhrases<T>(copy: AuditCopy | undefined, run: () => T): T {
  if (!copy) return run();
  const previous = phrases;
  phrases = copy;
  try {
    return run();
  } finally {
    phrases = previous;
  }
}

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SKIP_KEYS = new Set([
  "id",
  "created_at",
  "updated_at",
  "deleted_at",
  "created_by",
  "ok",
]);

export type AuditLookups = {
  tasks: Record<string, string>;
  people: Record<string, string>;
  roles: Record<string, string>;
  clients: Record<string, string>;
  projects: Record<string, string>;
  workstreams: Record<string, string>;
  weeks: Record<string, { start: string; workstream?: string; project?: string }>;
};

export type AuditField = { label: string; value: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asText(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function formatDay(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function formatMonth(iso: string) {
  const [year, month] = iso.slice(0, 10).split("-");
  if (!year || !month) return iso;
  return `${month}/${year}`;
}

function prettyValue(key: string, text: string) {
  const values = phrases.values;
  if (key === "status" || key === "estado") {
    if (text === "en_curso") return values.en_curso;
    if (text === "pausado") return values.pausado;
    if (text === "mantenimiento") return values.mantenimiento;
    if (text === "finalizado") return values.finalizado;
    if (text === "pending") return values.pending;
    if (text === "synced") return values.synced;
    if (text === "skipped") return values.skipped;
    if (text === "error") return values.error;
  }
  if (key === "kind" || key === "tipo") {
    if (text === "client") return values.client;
    if (text === "internal") return values.internal;
    if (text === "product") return values.product;
    if (text === "hours") return values.hours;
  }
  if (key === "billing_point") {
    if (text === "spuy") return values.spuy;
    if (text === "spar") return values.spar;
  }
  if (key === "resolution" || key === "file_retention_resolution") {
    if (text === "done") return values.done;
    if (text === "not_applicable") return values.not_applicable;
  }
  if (key === "source") {
    if (text === "manual") return values.manual;
    if (text === "drive_csv") return values.drive_csv;
    if (text === "hours_sheet") return values.hours_sheet;
  }
  if (
    key === "hidden" ||
    key === "oculto" ||
    key === "invoiced" ||
    key === "triggers_invoice" ||
    key === "always_on_duty" ||
    key === "added_manually"
  ) {
    if (text === "true" || text === "t" || text === "on" || text === "sí" || text === "yes") return values.yes;
    if (text === "false" || text === "f" || text === "no") return values.no;
  }
  return text;
}

function fieldLabel(key: string) {
  const fields = phrases.fields as Record<string, string>;
  return fields[key] ?? key.replaceAll("_", " ");
}

function roleValue(raw: string) {
  if (raw === "admin") return "Admin";
  if (raw === "pmom") return "PMom";
  if (raw === "pm") return "PM";
  if (raw === "staff") return "Staff";
  if (raw === "member") return phrases.values.member;
  return raw;
}

export function collectAuditIds(payloads: unknown[]) {
  const tasks = new Set<string>();
  const people = new Set<string>();
  const roles = new Set<string>();
  const clients = new Set<string>();
  const projects = new Set<string>();
  const workstreams = new Set<string>();
  const weeks = new Set<string>();

  function walk(value: unknown) {
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (!isRecord(value)) return;
    for (const [key, nested] of Object.entries(value)) {
      if (key === "_snap" || key.startsWith("_")) continue;
      if (key === "taskIds" || key === "task_ids" || key === "role_ids" || key === "roleIds") {
        const items = Array.isArray(nested) ? nested : nested != null ? [nested] : [];
        const bucket = key === "role_ids" || key === "roleIds" ? roles : tasks;
        for (const item of items) {
          const id = asText(item);
          if (id && UUID.test(id)) bucket.add(id);
        }
        continue;
      }
      const text = asText(nested);
      if (text && UUID.test(text)) {
        if (key === "task_id") tasks.add(text);
        else if (key === "person_id" || key === "personId") people.add(text);
        else if (key === "role_id") roles.add(text);
        else if (key === "client_id") clients.add(text);
        else if (key === "project_id" || key === "projectId" || key === "existing_project_id") projects.add(text);
        else if (key === "workstream_id" || key === "workstreamId") workstreams.add(text);
        else if (key === "timeline_week_id") weeks.add(text);
      }
      walk(nested);
    }
  }

  for (const payload of payloads) walk(payload);
  return { tasks, people, roles, clients, projects, workstreams, weeks };
}

function humanizeRecord(record: Record<string, unknown>, lookups: AuditLookups): AuditField[] {
  const fields: AuditField[] = [];
  const seen = new Set<string>();

  function add(label: string, value: string | null | undefined) {
    if (!value || seen.has(label)) return;
    seen.add(label);
    fields.push({ label, value });
  }

  for (const [key, raw] of Object.entries(record)) {
    if (key === "_snap" || key.startsWith("_")) continue;
    if ((key === "taskIds" || key === "task_ids") && (Array.isArray(raw) || typeof raw === "string")) {
      const items = Array.isArray(raw) ? raw : [raw];
      const names = items
        .map((item) => lookups.tasks[asText(item) ?? ""] ?? null)
        .filter((name): name is string => Boolean(name));
      if (names.length) add(phrases.fields.tasks, names.join(", "));
      continue;
    }
    if ((key === "role_ids" || key === "roleIds") && (Array.isArray(raw) || typeof raw === "string")) {
      const items = Array.isArray(raw) ? raw : [raw];
      const names = items
        .map((item) => lookups.roles[asText(item) ?? ""] ?? null)
        .filter((name): name is string => Boolean(name));
      if (names.length) add(phrases.fields.roles, names.join(", "));
      continue;
    }
    if (key === "personId") {
      add(phrases.fields.persona, lookups.people[asText(raw) ?? ""] ?? null);
      continue;
    }
    if (key === "projectId") {
      add(phrases.fields.proyecto, lookups.projects[asText(raw) ?? ""] ?? null);
      continue;
    }
    if (key === "workstreamId") {
      add(phrases.fields.workstream, lookups.workstreams[asText(raw) ?? ""] ?? null);
      continue;
    }
    if (key === "weekStart") {
      const day = asText(raw);
      if (day) add(phrases.fields.semana, formatDay(day));
      continue;
    }
    if (key === "id") {
      const text = asText(raw);
      if (text && !UUID.test(text)) add(phrases.fields.id, text);
      continue;
    }
    if (SKIP_KEYS.has(key) || key.endsWith("_id")) {
      const text = asText(raw);
      if (key === "task_id" && text) add(phrases.fields.tarea, lookups.tasks[text] ?? null);
      else if (key === "person_id" && text) add(phrases.fields.persona, lookups.people[text] ?? null);
      else if (key === "role_id" && text) add(phrases.fields.rol, lookups.roles[text] ?? null);
      else if (key === "client_id" && text) add(phrases.fields.cliente, lookups.clients[text] ?? null);
      else if ((key === "project_id" || key === "existing_project_id") && text) {
        add(phrases.fields.proyecto, lookups.projects[text] ?? null);
      } else if (key === "workstream_id" && text) add(phrases.fields.workstream, lookups.workstreams[text] ?? null);
      else if (key === "timeline_week_id" && text) {
        const week = lookups.weeks[text];
        if (week) {
          add(phrases.fields.semana, formatDay(week.start));
          add(phrases.fields.workstream, week.workstream);
          add(phrases.fields.proyecto, week.project);
        }
      }
      continue;
    }

    const text = asText(raw);
    if (!text || UUID.test(text)) continue;
    if (key === "app_role" || key === "role") add(phrases.fields.permiso, roleValue(text));
    else if (
      key === "week_start" ||
      key === "start_on" ||
      key === "end_on" ||
      key === "actual_end_on" ||
      key === "kickoff_on" ||
      key === "contract_signed_on" ||
      key === "delivery_on"
    )
      add(fieldLabel(key), formatDay(text));
    else if (key === "local_part") add(phrases.fields.mail, `${text}@sociopublico.com`);
    else if (key === "month" || key === "month_start") add(phrases.fields.month, formatMonth(text));
    else add(fieldLabel(key), prettyValue(key, text));
  }

  return fields;
}

export function formatAuditPayload(payload: unknown, lookups: AuditLookups, copy?: AuditCopy): AuditField[] {
  if (copy) return usingPhrases(copy, () => formatAuditPayload(payload, lookups));
  if (!isRecord(payload)) return [];
  const hasOld = "old" in payload;
  const hasNew = "new" in payload;
  if (hasOld || hasNew) {
    const before = isRecord(payload.old) ? humanizeRecord(payload.old, lookups) : [];
    const after = isRecord(payload.new) ? humanizeRecord(payload.new, lookups) : [];
    if (before.length && after.length) {
      const beforeMap = new Map(before.map((field) => [field.label, field.value]));
      const labels = new Set([...before.map((field) => field.label), ...after.map((field) => field.label)]);
      const diff: AuditField[] = [];
      for (const label of labels) {
        const prev = beforeMap.get(label);
        const next = after.find((field) => field.label === label)?.value;
        if (prev && next && prev !== next) diff.push({ label, value: `${prev} → ${next}` });
        else if (next && !prev) diff.push({ label, value: next });
        else if (prev && !next) diff.push({ label, value: fill(phrases.values.removed, { value: prev }) });
      }
      return diff.length ? diff : after;
    }
    return after.length ? after : before;
  }
  return humanizeRecord(payload, lookups);
}

export function formatLogWhen(iso: string, locale: "es" | "en" = "es") {
  return new Date(iso).toLocaleString(locale === "en" ? "en-US" : "es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    hourCycle: "h23",
  });
}

function pick(fields: AuditField[], label: string) {
  return fields.find((field) => field.label === label)?.value ?? null;
}

function q(value: string | null | undefined) {
  if (!value) return null;
  return `«${value}»`;
}

function hoursMergeEnds(payload: Record<string, unknown>) {
  const from = [payloadText(payload, "sourceClient"), payloadText(payload, "sourceProject")].filter(Boolean).join(" · ");
  const to = [payloadText(payload, "targetClient"), payloadText(payload, "targetProject")].filter(Boolean).join(" · ");
  return { from, to };
}

/** Saca el SQLSTATE (p. ej. «código P0001») y aclara el fallo viejo de unificar. */
export function readableAuditError(error: string | null | undefined, copy?: AuditCopy): string | null {
  if (copy) return usingPhrases(copy, () => readableAuditError(error));
  if (!error) return null;
  const clean = error
    .replace(/\s*—\s*(código|code) [0-9A-Z]{5}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;
  const bare = clean.replace(/\.$/, "");
  if (bare === "Elegí otro proyecto" || bare === "Choose another project") {
    return phrases.sameProjectReason;
  }
  return clean.endsWith(".") ? clean : `${clean}.`;
}

function payloadText(payload: Record<string, unknown>, key: string) {
  const text = asText(payload[key]);
  if (!text || UUID.test(text)) return null;
  return text;
}

function hasValue(payload: Record<string, unknown>, key: string) {
  return Boolean(asText(payload[key]));
}

function noun(table: string) {
  const known = phrases.nouns as Record<string, string>;
  return known[table] ?? fill(phrases.nouns.unknown, { table: table.replaceAll("_", " ") });
}

function identity(table: string, fields: AuditField[]) {
  const f = phrases.fields;
  const nombre = pick(fields, f.nombre);
  const id = pick(fields, f.id);
  const persona = pick(fields, f.persona);
  const mail = pick(fields, f.mail);
  const tarea = pick(fields, f.tarea);
  const descripcion = pick(fields, f.description);
  const archivo = pick(fields, f.file_name);
  const alias = pick(fields, f.alias);
  if (table === "projects") {
    if (nombre && id) return `${q(nombre)} (${id})`;
    return q(nombre || id);
  }
  if (table === "assignments" || table === "person_roles" || table === "time_entries" || table === "person_project_budgets") {
    const rol = pick(fields, f.rol);
    if (persona && rol) return fill(phrases.ofPersonRole, { person: q(persona) ?? "", role: q(rol) ?? "" });
    if (persona) return fill(phrases.ofPerson, { person: q(persona) ?? "" });
  }
  if (table === "profiles" || table === "app_emails") return mail ? fill(phrases.ofMail, { mail }) : null;
  if (descripcion) return q(descripcion);
  if (tarea && table !== "tasks") return q(tarea);
  if (archivo) return q(archivo);
  if (alias) return q(alias);
  if (nombre && id && nombre !== id) return `${q(nombre)} (${id})`;
  return q(nombre || mail || tarea || id);
}

function place(table: string, fields: AuditField[]) {
  const parts: string[] = [];
  const f = phrases.fields;
  const semana = pick(fields, f.semana);
  const workstream = pick(fields, f.workstream);
  const proyecto = pick(fields, f.proyecto);
  const cliente = pick(fields, f.cliente);
  if (semana && table !== "timeline_weeks") parts.push(fill(phrases.placeWeek, { week: semana }));
  if (workstream && table !== "workstreams" && proyecto && table !== "projects") {
    parts.push(fill(phrases.placeWsProject, { ws: q(workstream) ?? "", project: q(proyecto) ?? "" }));
  } else if (workstream && table !== "workstreams") {
    parts.push(fill(phrases.placeWs, { ws: q(workstream) ?? "" }));
  } else if (proyecto && table !== "projects") {
    parts.push(fill(phrases.placeProject, { project: q(proyecto) ?? "" }));
  }
  if (cliente && table !== "clients" && table !== "projects") parts.push(fill(phrases.placeClient, { client: q(cliente) ?? "" }));
  return parts.join(", ");
}

function subject(table: string, fields: AuditField[]) {
  return [noun(table), identity(table, fields), place(table, fields)].filter(Boolean).join(" ");
}

function hoursWhere(fields: AuditField[]) {
  const f = phrases.fields;
  const persona = q(pick(fields, f.persona)) ?? phrases.someone;
  const proyecto = pick(fields, f.proyecto) ?? pick(fields, f.projectLabel);
  const etiqueta = pick(fields, f.projectLabel);
  const mes = pick(fields, f.month);
  const donde = proyecto
    ? etiqueta && etiqueta !== proyecto
      ? `${q(proyecto)}${fill(phrases.hoursTag, { tag: q(etiqueta) ?? "" })}`
      : q(proyecto)
    : phrases.noNameProject;
  return fill(phrases.hoursWhere, {
    person: persona,
    where: donde ?? "",
    month: mes ? fill(phrases.monthSuffix, { month: mes }) : "",
  });
}

function changeBit(field: AuditField) {
  if (field.value.startsWith(phrases.values.removedPrefix)) {
    const previous = field.value.slice(phrases.values.removedPrefix.length);
    return fill(phrases.removedBit, { label: field.label.toLowerCase(), previous: q(previous) ?? "" });
  }
  const parts = field.value.split(" → ");
  if (parts.length === 2) {
    return fill(phrases.changedBit, { label: field.label.toLowerCase(), from: q(parts[0]) ?? "", to: q(parts[1]) ?? "" });
  }
  return fill(phrases.setBit, { label: field.label.toLowerCase(), value: q(field.value) ?? "" });
}

function diffFields(before: AuditField[], after: AuditField[]) {
  const beforeMap = new Map(before.map((field) => [field.label, field.value]));
  const labels = new Set([...before.map((field) => field.label), ...after.map((field) => field.label)]);
  const diff: AuditField[] = [];
  for (const label of labels) {
    const prev = beforeMap.get(label);
    const next = after.find((field) => field.label === label)?.value;
    if (prev && next && prev !== next) diff.push({ label, value: `${prev} → ${next}` });
    else if (next && !prev) diff.push({ label, value: next });
    else if (prev && !next) diff.push({ label, value: fill(phrases.values.removed, { value: prev }) });
  }
  return diff;
}

function turnedOff(field: AuditField) {
  return field.value.startsWith(phrases.values.removedPrefix.trim()) || field.value.endsWith(`→ ${phrases.values.no}`);
}

function whereBit(table: string, fields: AuditField[]) {
  const donde = place(table, fields);
  return donde ? fill(phrases.spaceWhere, { where: donde }) : "";
}

function describeInsert(table: string, after: AuditField[]) {
  const f = phrases.fields;
  if (table === "assignments") {
    return fill(phrases.assigned, {
      person: q(pick(after, f.persona)) ?? phrases.someone,
      role: q(pick(after, f.rol)) ?? phrases.aRole,
      where: whereBit(table, after),
    });
  }
  if (table === "timeline_week_tasks") {
    return fill(phrases.putTask, {
      task: q(pick(after, f.tarea)) ?? phrases.unnamed,
      where: whereBit(table, after),
    });
  }
  if (table === "person_roles") {
    return fill(phrases.addedRole, {
      role: q(pick(after, f.rol)) ?? phrases.unnamed,
      person: q(pick(after, f.persona)) ?? phrases.aPerson,
    });
  }
  if (table === "task_roles") {
    return fill(phrases.linkedRole, {
      role: q(pick(after, f.rol)) ?? phrases.unnamed,
      task: q(pick(after, f.tarea)) ?? phrases.unnamed,
    });
  }
  if (table === "time_entries") {
    return fill(phrases.notedHours, { hours: pick(after, f.hours) ?? "?", where: hoursWhere(after) });
  }
  if (table === "person_project_budgets") {
    const horas = pick(after, f.hours) ?? pick(after, f.estimated_hours) ?? "0";
    return fill(phrases.budget, { hours: horas, where: hoursWhere(after) });
  }
  const labels = new Set([
    f.nombre, f.id, f.persona, f.mail, f.tarea, f.description, f.rol, f.workstream, f.proyecto, f.semana, f.file_name, f.alias,
  ]);
  const extras = after
    .filter((field) => !labels.has(field.label))
    .slice(0, 5)
    .map((field) => fill(phrases.fieldBit, { label: field.label.toLowerCase(), value: q(field.value) ?? "" }));
  const subjectText = subject(table, after);
  return extras.length
    ? fill(phrases.createdExtra, { subject: subjectText, extra: extras.join(", ") })
    : fill(phrases.created, { subject: subjectText });
}

function describeDelete(table: string, before: AuditField[]) {
  const f = phrases.fields;
  if (table === "assignments") {
    const rol = pick(before, f.rol);
    return fill(phrases.removedAssignment, {
      person: q(pick(before, f.persona)) ?? phrases.someone,
      role: rol ? fill(phrases.asRole, { role: q(rol) ?? "" }) : "",
      where: whereBit(table, before),
    });
  }
  if (table === "timeline_week_tasks") {
    const semana = pick(before, f.semana);
    const workstream = pick(before, f.workstream);
    const proyecto = pick(before, f.proyecto);
    const donde = [
      semana ? fill(phrases.taskFromWeek, { week: semana }) : null,
      workstream ? fill(phrases.taskFromWs, { ws: q(workstream) ?? "" }) : null,
      proyecto ? fill(phrases.taskFromProject, { project: q(proyecto) ?? "" }) : null,
    ]
      .filter(Boolean)
      .join(" ");
    return fill(phrases.removedTask, {
      task: q(pick(before, f.tarea)) ?? phrases.unnamed,
      where: donde ? ` ${donde}` : "",
    });
  }
  if (table === "person_roles") {
    return fill(phrases.removedPersonRole, {
      role: q(pick(before, f.rol)) ?? phrases.unnamed,
      person: q(pick(before, f.persona)) ?? phrases.aPerson,
    });
  }
  if (table === "task_roles") {
    return fill(phrases.removedTaskRole, {
      role: q(pick(before, f.rol)) ?? phrases.unnamed,
      task: q(pick(before, f.tarea)) ?? phrases.unnamed,
    });
  }
  if (table === "time_entries") {
    const horas = pick(before, f.hours);
    return fill(phrases.deletedHours, {
      hours: horas ? fill(phrases.deletedHoursOf, { hours: horas }) : phrases.deletedHoursThe,
      where: hoursWhere(before),
    });
  }
  return fill(phrases.deleted, { subject: subject(table, before) });
}

function describeUpdate(table: string, before: AuditField[], after: AuditField[]) {
  const diffs = diffFields(before, after);
  const fields = after.length ? after : before;
  const who = subject(table, fields);
  if (!diffs.length) return fill(phrases.updatedSame, { who });

  const f = phrases.fields;
  const only = diffs.length === 1 ? diffs[0] : null;
  if (only?.label === f.oculto) {
    const nombre = q(pick(fields, f.nombre)) ?? phrases.aPerson;
    return fill(turnedOff(only) ? phrases.showedAgain : phrases.hid, { name: nombre });
  }
  if (only?.label === f.archivado) {
    return fill(turnedOff(only) ? phrases.activated : phrases.archived, { who });
  }
  if (only?.label === f.invoiced) {
    return fill(turnedOff(only) ? phrases.unmarkedInvoice : phrases.markedInvoice, { who });
  }
  if (only?.label === f.permiso) {
    const mail = pick(after, f.mail) ?? pick(before, f.mail) ?? phrases.aUser;
    return fill(phrases.changedPermission, { mail, change: changeBit(only) });
  }
  if (only?.label === f.nombre && (table === "people" || table === "projects" || table === "workstreams" || table === "roles" || table === "tasks")) {
    return fill(phrases.renamed, { who, change: changeBit(only) });
  }
  if (only?.label === f.estado && (table === "projects" || table === "workstreams")) {
    const parts = only.value.split(" → ");
    if (parts.length === 2) return fill(phrases.movedStatus, { who, from: parts[0], to: parts[1] });
  }
  if (table === "time_entries" && diffs.every((field) => field.label === f.hours)) {
    return fill(phrases.changedHours, { where: hoursWhere(fields), change: changeBit(diffs[0]) });
  }
  return fill(phrases.edited, { who, changes: diffs.map(changeBit).join("; ") });
}

function describeDb(action: string, payload: Record<string, unknown>, lookups: AuditLookups) {
  const match = action.match(/^db\.(insert|update|delete)\.(.+)$/);
  if (!match) return null;
  const [, op, table] = match;
  const before = isRecord(payload.old) ? humanizeRecord(payload.old, lookups) : [];
  const after = isRecord(payload.new) ? humanizeRecord(payload.new, lookups) : [];
  if (op === "insert") return describeInsert(table, after);
  if (op === "delete") return describeDelete(table, before);
  return describeUpdate(table, before, after);
}

function personName(payload: Record<string, unknown>, lookups: AuditLookups, resourceName: string | null) {
  const id = asText(payload.personId) ?? asText(payload.person_id);
  if (id && lookups.people[id]) return lookups.people[id];
  return payloadText(payload, "display_name") ?? payloadText(payload, "nombre") ?? resourceName;
}

function projectName(payload: Record<string, unknown>, lookups: AuditLookups, resourceName: string | null) {
  const id = asText(payload.project_id) ?? asText(payload.projectId) ?? asText(payload.existing_project_id);
  if (id && lookups.projects[id]) return lookups.projects[id];
  return payloadText(payload, "project") ?? payloadText(payload, "code") ?? resourceName;
}

function describeApp(
  action: string,
  payload: Record<string, unknown>,
  lookups: AuditLookups,
  resourceName: string | null,
) {
  const nombre = payloadText(payload, "name") ?? payloadText(payload, "display_name") ?? payloadText(payload, "nombre");
  const codigo = payloadText(payload, "code");
  const cliente = payloadText(payload, "new_client_name") ?? pick(humanizeRecord(payload, lookups), phrases.fields.cliente);
  const estado = prettyValue("status", payloadText(payload, "status") ?? "");
  const persona = personName(payload, lookups, null);
  const proyecto = projectName(payload, lookups, resourceName);
  const mail =
    payloadText(payload, "email") ??
    (payloadText(payload, "local_part") ? `${payloadText(payload, "local_part")}@sociopublico.com` : null);
  const permiso = roleValue(payloadText(payload, "role") ?? payloadText(payload, "app_role") ?? "");
  const descripcion = payloadText(payload, "description");
  const tipo = prettyValue("kind", payloadText(payload, "kind") ?? "");
  const semana = payloadText(payload, "weekStart");
  const tareas = pick(humanizeRecord(payload, lookups), phrases.fields.tasks);
  const roles = pick(humanizeRecord(payload, lookups), phrases.fields.roles);
  const name = q(nombre) ?? q(resourceName) ?? phrases.unnamed;

  switch (action) {
    case "page.view":
      return null;
    case "projects.create":
      return fill(phrases.createdProject, {
        name: q(nombre) ?? phrases.unnamed,
        code: codigo ? fill(phrases.codeBit, { code: codigo }) : "",
        client: cliente ? fill(phrases.clientBit, { client: q(cliente) ?? "" }) : "",
        status: estado ? fill(phrases.statusBit, { status: estado }) : "",
      });
    case "projects.update":
      return fill(phrases.savedProject, {
        name,
        code: codigo ? fill(phrases.codeBit, { code: codigo }) : "",
      });
    case "projects.update_status":
      return fill(phrases.statusProject, {
        name: q(resourceName) ?? q(codigo) ?? phrases.unnamed,
        status: estado || phrases.otherStatus,
      });
    case "projects.confirm":
      return fill(phrases.confirmedProject, { name: q(resourceName) ?? phrases.unnamed });
    case "projects.import_ficha":
      return fill(phrases.imported, { name: q(resourceName) ?? phrases.unnamed });
    case "projects.file_retention_resolve": {
      const resolution = prettyValue("resolution", payloadText(payload, "resolution") ?? "");
      const label = q(resourceName) ?? phrases.unnamed;
      return fill(resolution === phrases.values.not_applicable ? phrases.retentionNa : phrases.retentionDone, { name: label });
    }
    case "workstreams.create":
      return fill(phrases.createdWs, {
        name: q(payloadText(payload, "workstream_name") ?? nombre) ?? phrases.unnamed,
        project: q(proyecto) ?? phrases.unnamed,
        status: estado ? fill(phrases.statusBit, { status: estado }) : "",
      });
    case "workstreams.update":
      return fill(phrases.editedWs, {
        name,
        status: estado ? fill(phrases.wsStatusBit, { status: estado }) : "",
      });
    case "workstreams.update_status":
      return fill(phrases.statusWs, { name: q(resourceName) ?? phrases.unnamed, status: estado || phrases.otherStatus });
    case "projects.add_assignment":
      return fill(phrases.assignedProject, {
        person: q(persona) ?? phrases.someone,
        role: q(pick(humanizeRecord(payload, lookups), phrases.fields.rol)) ?? phrases.aRole,
        name: q(resourceName) ?? phrases.unnamed,
      });
    case "projects.remove_assignment":
      return fill(phrases.removedProject, { name: q(proyecto) ?? q(resourceName) ?? phrases.unnamed });
    case "workstreams.add_assignment":
      return fill(phrases.assignedWs, {
        person: q(persona) ?? phrases.someone,
        role: q(pick(humanizeRecord(payload, lookups), phrases.fields.rol)) ?? phrases.aRole,
        name: q(resourceName) ?? phrases.unnamed,
      });
    case "workstreams.remove_assignment":
      return fill(phrases.removedWs, { name: q(resourceName) ?? phrases.unnamed });
    case "timeline.set_week_tasks":
      return fill(payload.projectId ? phrases.weekTasksProject : phrases.weekTasks, {
        week: semana ? formatDay(semana) : phrases.noDate,
        name: q(resourceName) ?? phrases.unnamed,
        tasks: tareas ? fill(phrases.withTasks, { tasks: tareas }) : phrases.withoutTasks,
      });
    case "catalog.upsert_person":
      return fill(hasValue(payload, "id") ? phrases.editedPerson : phrases.addedPerson, {
        name: q(nombre) ?? (hasValue(payload, "id") ? q(resourceName) : null) ?? phrases.unnamed,
        roles: roles ? fill(phrases.withRoles, { roles }) : "",
      });
    case "catalog.rename_person":
      return fill(phrases.renamedPerson, { name: q(nombre) ?? phrases.unnamed });
    case "catalog.set_person_hidden": {
      const who = q(resourceName) ?? q(persona) ?? phrases.aPerson;
      return fill(prettyValue("hidden", asText(payload.hidden) ?? "") === phrases.values.yes ? phrases.hidPerson : phrases.showedPerson, { name: who });
    }
    case "catalog.set_person_lead":
      return fill(payload.isLead === true ? phrases.markedLead : phrases.unmarkedLead, {
        name: q(resourceName) ?? q(persona) ?? phrases.aPerson,
      });
    case "catalog.upsert_role":
      return fill(phrases.editedRole, {
        verb: hasValue(payload, "id") ? phrases.verbs.updated : phrases.verbs.added,
        name: q(nombre) ?? phrases.unnamed,
        tasks: tareas ? fill(phrases.withTasksComma, { tasks: tareas }) : "",
      });
    case "catalog.archive_role":
      return fill(phrases.archivedRole, { name: q(resourceName) ?? phrases.unnamed });
    case "catalog.upsert_task":
      return fill(phrases.editedTask, {
        verb: hasValue(payload, "id") ? phrases.verbs.updated : phrases.verbs.added,
        name: q(nombre) ?? phrases.unnamed,
        roles: roles ? fill(phrases.forRoles, { roles }) : "",
      });
    case "catalog.archive_task":
      return fill(phrases.archivedTask, { name: q(resourceName) ?? phrases.unnamed });
    case "users.add_user":
      return fill(phrases.addedUser, {
        mail: mail ?? phrases.aUser,
        role: permiso || phrases.values.member,
        person: persona ? fill(phrases.linkedPerson, { person: q(persona) ?? "" }) : "",
      });
    case "users.set_role":
      return fill(phrases.setRole, {
        mail: mail ?? resourceName ?? phrases.aUser,
        role: permiso || phrases.otherPermission,
      });
    case "users.set_person":
      return persona
        ? fill(phrases.linkedUser, { mail: mail ?? resourceName ?? phrases.aUser, person: q(persona) ?? "" })
        : fill(phrases.unlinkedUser, { mail: mail ?? resourceName ?? phrases.aUser });
    case "users.add_editor":
      return fill(phrases.invitedEditor, { mail: mail ?? phrases.aUser });
    case "deliverables.create":
      return payload.project_id
        ? fill(phrases.createdDeliverableProject, {
            name: q(descripcion) ?? phrases.noDescription,
            kind: tipo ? fill(phrases.kindBit, { kind: tipo }) : "",
            project: q(resourceName) ?? phrases.unnamed,
          })
        : fill(phrases.createdDeliverable, {
            name: q(descripcion) ?? phrases.noDescription,
            kind: tipo ? fill(phrases.kindBit, { kind: tipo }) : "",
            ws: q(resourceName) ?? phrases.unnamed,
          });
    case "deliverables.update":
      return fill(phrases.editedDeliverable, {
        name: q(descripcion) ?? q(resourceName) ?? phrases.noDescription,
        kind: tipo ? fill(phrases.kindBit, { kind: tipo }) : "",
      });
    case "deliverables.archive":
      return fill(phrases.archivedDeliverable, { name: q(resourceName) ?? phrases.unnamed });
    case "deliverables.set_invoiced": {
      const label = q(resourceName) ?? phrases.unnamed;
      return fill(
        prettyValue("invoiced", asText(payload.invoiced) ?? "") === phrases.values.yes
          ? phrases.invoicedOn
          : phrases.invoicedOff,
        { name: label },
      );
    }
    case "hours.update_month":
      return fill(phrases.monthHours, {
        hours: payloadText(payload, "hours") ?? "?",
        person: q(persona) ?? phrases.someone,
        project: q(payloadText(payload, "project")) ?? phrases.aProject,
        month: payloadText(payload, "month")
          ? fill(phrases.forMonth, { month: formatMonth(payloadText(payload, "month") ?? "") })
          : "",
      });
    case "hours.update_budget":
      return fill(phrases.budgetSet, {
        person: q(persona) ?? phrases.someone,
        project: q(payloadText(payload, "project")) ?? phrases.aProject,
        hours: payloadText(payload, "hours") ?? "0",
      });
    case "hours.add_person":
      return fill(phrases.addedToHours, {
        person: q(persona) ?? phrases.someone,
        project: q(payloadText(payload, "project")) ?? phrases.aProject,
      });
    case "hours.update_status":
      return fill(phrases.hoursStatus, {
        project: q(payloadText(payload, "project")) ?? phrases.aProject,
        status: payloadText(payload, "status") ?? phrases.noStatus,
      });
    case "hours.merge_projects": {
      const { from, to } = hoursMergeEnds(payload);
      return fill(phrases.merged, { from: q(from) ?? phrases.aProject, to: q(to) ?? phrases.other });
    }
    case "hours.link_project_alias":
      return fill(phrases.linkedAlias, {
        alias: q(payloadText(payload, "alias") ?? payloadText(payload, "raw_project_label")) ?? phrases.aName,
        project: q(proyecto) ?? phrases.unnamed,
      });
    case "hours.unlink_project_alias":
      return fill(phrases.unlinkedAlias, { name: q(resourceName) ?? q(proyecto) ?? phrases.unnamed });
    case "hours.load_drive_file":
      return fill(phrases.pressedLoad, { name: q(resourceName) ?? phrases.hoursFile });
    case "hours.skip_drive_file":
      return fill(phrases.pressedSkip, { name: q(resourceName) ?? phrases.hoursFile });
    case "hours.import_sheet":
      return payloadText(payload, "entriesUpserted")
        ? fill(phrases.pressedOverwriteCount, { count: payloadText(payload, "entriesUpserted") ?? "" })
        : phrases.pressedOverwrite;
    case "hours.register_drive_files":
      return payloadText(payload, "upserted")
        ? fill(phrases.pressedRefreshCount, { count: payloadText(payload, "upserted") ?? "" })
        : phrases.pressedRefresh;
    case "drive.connect":
      return phrases.driveOn;
    case "drive.disconnect":
      return phrases.driveOff;
    case "audit.revert":
      return phrases.reverted;
    case "auth.login_failed":
      return fill(phrases.loginFailed, { mail: mail ? fill(phrases.loginOf, { mail }) : "" });
    default: {
      const fields = humanizeRecord(payload, lookups).slice(0, 6);
      if (!fields.length) {
        return resourceName ? fill(phrases.didChangeOn, { name: q(resourceName) ?? "" }) : phrases.didChange;
      }
      const detalle = fields.map((field) => fill(phrases.fieldBit, { label: field.label.toLowerCase(), value: q(field.value) ?? "" })).join(", ");
      return resourceName
        ? fill(phrases.onResource, { name: q(resourceName) ?? "", detail: detalle })
        : `${detalle.charAt(0).toUpperCase()}${detalle.slice(1)}.`;
    }
  }
}

function buttonLabel(action: string) {
  const buttons = phrases.buttons as Record<string, string>;
  return buttons[action];
}

function dbNoun(table: string) {
  const nouns = phrases.db as unknown as Record<string, readonly [string, string]>;
  return nouns[table]?.[1] ?? table.replaceAll("_", " ");
}

export type AuditKind = "vista" | "modificacion";

export function auditKind(action: string): AuditKind {
  return action === "page.view" ? "vista" : "modificacion";
}

export function auditKindLabel(kind: AuditKind, copy?: AuditCopy): string {
  if (copy) return usingPhrases(copy, () => auditKindLabel(kind));
  return kind === "vista" ? phrases.kinds.view : phrases.kinds.change;
}

function viewTitle(path: string | null) {
  const clean = (path ?? "").split("?")[0];
  const v = phrases.views;
  if (!clean || clean === "/" || clean === "/timeline") return v.home;
  if (clean === "/projects" || clean === "/proyectos") return v.projects;
  if (clean === "/projects/new" || clean === "/proyectos/nuevo") return v.newProject;
  if (clean.startsWith("/projects/") || clean.startsWith("/proyectos/")) return v.project;
  if (clean.startsWith("/workstreams/")) return v.workstream;
  if (clean === "/people" || clean === "/personas") return v.people;
  if (clean === "/workload" || clean === "/carga") return v.workload;
  if (clean === "/tasks" || clean === "/tareas") return v.tasks;
  if (clean === "/roles") return v.roles;
  if (clean === "/deliverables" || clean === "/staff") return v.deliverables;
  if (clean === "/hours" || clean === "/horas") return v.hours;
  if (clean === "/hours/sync" || clean === "/horas/sync") return v.sync;
  if (clean === "/users" || clean === "/usuarios") return v.users;
  if (clean === "/log") return v.log;
  if (clean.startsWith("/help") || clean.startsWith("/ayuda")) return v.help;
  if (clean.startsWith("/integrations") || clean.startsWith("/integraciones")) return v.sync;
  return fill(v.path, { path: clean });
}

export function auditActionTitle(
  action: string,
  path?: string | null,
  payload?: unknown,
  copy?: AuditCopy,
): string {
  if (copy) return usingPhrases(copy, () => auditActionTitle(action, path, payload));
  if (action === "page.view") return viewTitle(path ?? null);
  const record = isRecord(payload) ? payload : {};
  if (action === "projects.file_retention_resolve") {
    const resolution = prettyValue("resolution", payloadText(record, "resolution") ?? "");
    return resolution === phrases.values.not_applicable ? phrases.buttons.retentionNa : phrases.buttons.retentionDone;
  }
  if (action === "catalog.set_person_hidden") {
    return prettyValue("hidden", asText(record.hidden) ?? "") === phrases.values.yes ? phrases.buttons.hide : phrases.buttons.show;
  }
  if (action === "hours.merge_projects") {
    const { from, to } = hoursMergeEnds(record);
    if (from && to) return fill(phrases.buttons.mergeWith, { from, to });
    return phrases.buttons["hours.merge_projects"];
  }
  const labeled = buttonLabel(action);
  if (labeled) return labeled;
  const db = action.match(/^db\.(insert|update|delete)\.(.+)$/);
  if (db) {
    const verb = db[1] === "insert" ? phrases.verbs.added : db[1] === "delete" ? phrases.verbs.deleted : phrases.verbs.updated;
    return `${verb} ${dbNoun(db[2])}`;
  }
  return action.replaceAll(".", " ").replaceAll("_", " ");
}

export function describeVisibleAudit(
  input: {
    action: string;
    path?: string | null;
    payload: unknown;
    ok?: boolean;
    error?: string | null;
    resourceName?: string | null;
  },
  lookups: AuditLookups,
  count = 1,
  copy?: AuditCopy,
): string {
  if (copy) return usingPhrases(copy, () => describeVisibleAudit(input, lookups, count));
  if (count > 1) {
    const db = input.action.match(/^db\.(insert|update|delete)\.(.+)$/);
    if (db) {
      const verb = db[1] === "insert" ? phrases.verbs.summed : db[1] === "delete" ? phrases.verbs.deleted : phrases.verbs.updated;
      const sentence = fill(phrases.verbs.batch, { verb, count: String(count), noun: dbNoun(db[2]) });
      if (input.ok === false) return failedAuditSentence(sentence, input.error);
      return sentence;
    }
  }
  return describeAuditEvent(input, lookups);
}

export function canRevertAudit(
  action: string,
  ok: boolean,
  revertedAt: string | null,
  payload: unknown,
) {
  if (!ok || revertedAt) return false;
  if (action === "page.view" || action.startsWith("auth.")) return false;
  if (action === "drive.connect" || action === "drive.disconnect") return false;
  if (action.startsWith("db.")) {
    return isRecord(payload) && payload._snap != null;
  }
  return true;
}

function failedAuditSentence(sentence: string, error: string | null | undefined) {
  const reason = readableAuditError(error);
  const attempt = sentence.replace(/\.$/, "");
  const lead = fill(phrases.failedLead, { attempt: `${attempt.charAt(0).toLowerCase()}${attempt.slice(1)}` });
  return reason ? fill(phrases.failedReason, { lead, reason }) : `${lead}.`;
}

export function describeAuditEvent(
  input: {
    action: string;
    path?: string | null;
    payload: unknown;
    ok?: boolean;
    error?: string | null;
    resourceName?: string | null;
  },
  lookups: AuditLookups,
  copy?: AuditCopy,
): string {
  if (copy) return usingPhrases(copy, () => describeAuditEvent(input, lookups));
  const payload = isRecord(input.payload) ? input.payload : {};
  let sentence =
    input.action === "page.view"
      ? fill(phrases.openedPage, { path: input.path || phrases.openedSomePage })
      : describeDb(input.action, payload, lookups) ??
        describeApp(input.action, payload, lookups, input.resourceName ?? null);
  if (!sentence) sentence = phrases.didChange;
  if (input.ok === false && input.action === "hours.merge_projects") {
    const { from, to } = hoursMergeEnds(payload);
    const what = fill(phrases.mergeWhat, { from: q(from) ?? phrases.aProject, to: q(to) ?? phrases.other });
    const reason = readableAuditError(input.error);
    return reason ? fill(phrases.failedWhatReason, { what, reason }) : fill(phrases.failedWhat, { what });
  }
  if (input.ok === false) return failedAuditSentence(sentence, input.error);
  return sentence;
}
