const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FIELD_LABEL: Record<string, string> = {
  tarea: "Tarea",
  semana: "Semana",
  workstream: "Workstream",
  proyecto: "Proyecto",
  persona: "Persona",
  rol: "Rol",
  cliente: "Cliente",
  nombre: "Nombre",
  display_name: "Nombre",
  id: "ID",
  code: "ID",
  name: "Nombre",
  estado: "Estado",
  status: "Estado",
  tipo: "Tipo",
  kind: "Tipo",
  ficha: "Ficha",
  ficha_url: "Ficha",
  partner: "Partner",
  contract_signed_on: "Firma",
  proposal_url: "Propuesta",
  drive_folder_url: "Carpeta general",
  planned_duration: "Duración prevista",
  kickoff_on: "Kickoff",
  end_on: "Fin",
  actual_end_on: "Fin real",
  payment_schedule: "Agenda de pagos",
  billing_point: "Punto de cobro",
  comments: "Comentarios",
  comment: "Comentario",
  confirmed_at: "Confirmado",
  contact_type: "Tipo de contacto",
  job_title: "Cargo",
  phone: "Teléfono",
  description: "Descripción",
  triggers_invoice: "Dispara factura",
  invoice_percent: "Porcentaje",
  delivery_on: "Fecha de entrega",
  url: "Link",
  invoiced: "Facturado",
  sort_order: "Orden",
  permiso: "Permiso",
  app_role: "Permiso",
  mail: "Mail",
  email: "Mail",
  oculto: "Oculto",
  hidden: "Oculto",
  color: "Color",
  inicio: "Inicio",
  start_on: "Inicio",
  fin: "Fin",
  week_start: "Semana",
  local_part: "Mail",
  role: "Permiso",
  workstream_name: "Workstream",
  existing_project_id: "Proyecto",
  path: "Ruta",
  archivado: "Archivado",
  resolución: "Retención de archivos",
  resolution: "Retención de archivos",
  hours: "Horas",
  estimated_hours: "Horas presupuestadas",
  month: "Mes",
  month_start: "Mes",
  project: "Proyecto",
  sourceProject: "Proyecto de origen",
  sourceClient: "Cliente de origen",
  targetProject: "Proyecto destino",
  targetClient: "Cliente destino",
  alias: "Alias",
  file_name: "Archivo",
  raw_project_label: "Proyecto",
  raw_client_label: "Cliente",
};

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
  if (key === "status" || key === "estado") {
    if (text === "en_curso") return "En curso";
    if (text === "pausado") return "Pausado";
    if (text === "mantenimiento") return "Mantenimiento";
    if (text === "finalizado") return "Finalizado";
    if (text === "pending") return "Pendiente";
    if (text === "synced") return "Importado";
    if (text === "skipped") return "Omitido";
    if (text === "error") return "Error";
  }
  if (key === "kind" || key === "tipo") {
    if (text === "client") return "Cliente";
    if (text === "internal") return "Interno";
    if (text === "product") return "Producto";
    if (text === "hours") return "Horas";
  }
  if (key === "billing_point") {
    if (text === "spuy") return "SPUY";
    if (text === "spar") return "SPAR";
  }
  if (key === "resolution" || key === "file_retention_resolution") {
    if (text === "done") return "hecho";
    if (text === "not_applicable") return "no aplica";
  }
  if (key === "source") {
    if (text === "manual") return "carga manual";
    if (text === "drive_csv") return "Drive";
    if (text === "hours_sheet") return "planilla";
  }
  if (
    key === "hidden" ||
    key === "oculto" ||
    key === "invoiced" ||
    key === "triggers_invoice" ||
    key === "always_on_duty" ||
    key === "added_manually"
  ) {
    if (text === "true" || text === "t" || text === "on" || text === "sí") return "sí";
    if (text === "false" || text === "f" || text === "no") return "no";
  }
  return text;
}

function fieldLabel(key: string) {
  return FIELD_LABEL[key] ?? key.replaceAll("_", " ");
}

function roleValue(raw: string) {
  if (raw === "admin") return "Admin";
  if (raw === "pmom") return "PMom";
  if (raw === "pm") return "PM";
  if (raw === "staff") return "Staff";
  if (raw === "member") return "Lector";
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
      if (names.length) add("Tareas", names.join(", "));
      continue;
    }
    if ((key === "role_ids" || key === "roleIds") && (Array.isArray(raw) || typeof raw === "string")) {
      const items = Array.isArray(raw) ? raw : [raw];
      const names = items
        .map((item) => lookups.roles[asText(item) ?? ""] ?? null)
        .filter((name): name is string => Boolean(name));
      if (names.length) add("Roles", names.join(", "));
      continue;
    }
    if (key === "personId") {
      add("Persona", lookups.people[asText(raw) ?? ""] ?? null);
      continue;
    }
    if (key === "projectId") {
      add("Proyecto", lookups.projects[asText(raw) ?? ""] ?? null);
      continue;
    }
    if (key === "workstreamId") {
      add("Workstream", lookups.workstreams[asText(raw) ?? ""] ?? null);
      continue;
    }
    if (key === "weekStart") {
      const day = asText(raw);
      if (day) add("Semana", formatDay(day));
      continue;
    }
    if (key === "id") {
      const text = asText(raw);
      if (text && !UUID.test(text)) add("ID", text);
      continue;
    }
    if (SKIP_KEYS.has(key) || key.endsWith("_id")) {
      const text = asText(raw);
      if (key === "task_id" && text) add("Tarea", lookups.tasks[text] ?? null);
      else if (key === "person_id" && text) add("Persona", lookups.people[text] ?? null);
      else if (key === "role_id" && text) add("Rol", lookups.roles[text] ?? null);
      else if (key === "client_id" && text) add("Cliente", lookups.clients[text] ?? null);
      else if ((key === "project_id" || key === "existing_project_id") && text) {
        add("Proyecto", lookups.projects[text] ?? null);
      } else if (key === "workstream_id" && text) add("Workstream", lookups.workstreams[text] ?? null);
      else if (key === "timeline_week_id" && text) {
        const week = lookups.weeks[text];
        if (week) {
          add("Semana", formatDay(week.start));
          add("Workstream", week.workstream);
          add("Proyecto", week.project);
        }
      }
      continue;
    }

    const text = asText(raw);
    if (!text || UUID.test(text)) continue;
    if (key === "app_role" || key === "role") add("Permiso", roleValue(text));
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
    else if (key === "local_part") add("Mail", `${text}@sociopublico.com`);
    else if (key === "month" || key === "month_start") add("Mes", formatMonth(text));
    else add(fieldLabel(key), prettyValue(key, text));
  }

  return fields;
}

export function formatAuditPayload(payload: unknown, lookups: AuditLookups): AuditField[] {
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
        else if (prev && !next) diff.push({ label, value: `se quitó ${prev}` });
      }
      return diff.length ? diff : after;
    }
    return after.length ? after : before;
  }
  return humanizeRecord(payload, lookups);
}

export function formatLogWhen(iso: string) {
  return new Date(iso).toLocaleString("es-AR", {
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

const NOUN: Record<string, string> = {
  projects: "el proyecto",
  workstreams: "el workstream",
  people: "la persona",
  roles: "el rol",
  tasks: "la tarea",
  assignments: "la asignación",
  clients: "el cliente",
  deliverables: "el entregable",
  project_contacts: "el contacto",
  timeline_weeks: "la semana del timeline",
  timeline_week_tasks: "la tarea de la semana",
  profiles: "el usuario",
  app_emails: "el usuario",
  editor_emails: "el editor",
  admin_emails: "el admin",
  time_entries: "las horas",
  person_project_budgets: "el presupuesto de horas",
  project_aliases: "el alias de proyecto",
  person_name_aliases: "el alias de persona",
  drive_person_aliases: "el alias de carpeta",
  drive_hours_files: "el archivo de horas",
  hours_label_redirects: "el redireccionamiento de horas",
  person_roles: "el rol de la persona",
  task_roles: "el rol de la tarea",
  deliverable: "el entregable",
};

const IDENTITY_LABELS = new Set([
  "Nombre",
  "ID",
  "Persona",
  "Mail",
  "Tarea",
  "Descripción",
  "Rol",
  "Workstream",
  "Proyecto",
  "Semana",
  "Archivo",
  "Alias",
]);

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
export function readableAuditError(error: string | null | undefined) {
  if (!error) return null;
  const clean = error
    .replace(/\s*—\s*código [0-9A-Z]{5}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;
  if (clean === "Elegí otro proyecto." || clean === "Elegí otro proyecto") {
    return "El proyecto elegido ya es el mismo: coincide el nombre o un alias lo lleva al de origen.";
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
  return NOUN[table] ?? `el registro de ${table.replaceAll("_", " ")}`;
}

function identity(table: string, fields: AuditField[]) {
  const nombre = pick(fields, "Nombre");
  const id = pick(fields, "ID");
  const persona = pick(fields, "Persona");
  const mail = pick(fields, "Mail");
  const tarea = pick(fields, "Tarea");
  const descripcion = pick(fields, "Descripción");
  const archivo = pick(fields, "Archivo");
  const alias = pick(fields, "Alias");
  if (table === "projects") {
    if (nombre && id) return `${q(nombre)} (${id})`;
    return q(nombre || id);
  }
  if (table === "assignments" || table === "person_roles" || table === "time_entries" || table === "person_project_budgets") {
    const rol = pick(fields, "Rol");
    if (persona && rol) return `de ${q(persona)} como ${q(rol)}`;
    if (persona) return `de ${q(persona)}`;
  }
  if (table === "profiles" || table === "app_emails") return mail ? `de ${mail}` : null;
  if (descripcion) return q(descripcion);
  if (tarea && table !== "tasks") return q(tarea);
  if (archivo) return q(archivo);
  if (alias) return q(alias);
  if (nombre && id && nombre !== id) return `${q(nombre)} (${id})`;
  return q(nombre || mail || tarea || id);
}

function place(table: string, fields: AuditField[]) {
  const parts: string[] = [];
  const semana = pick(fields, "Semana");
  const workstream = pick(fields, "Workstream");
  const proyecto = pick(fields, "Proyecto");
  const cliente = pick(fields, "Cliente");
  if (semana && table !== "timeline_weeks") parts.push(`en la semana del ${semana}`);
  if (workstream && table !== "workstreams" && proyecto && table !== "projects") {
    parts.push(`en el workstream ${q(workstream)} del proyecto ${q(proyecto)}`);
  } else if (workstream && table !== "workstreams") {
    parts.push(`en el workstream ${q(workstream)}`);
  } else if (proyecto && table !== "projects") {
    parts.push(`en el proyecto ${q(proyecto)}`);
  }
  if (cliente && table !== "clients" && table !== "projects") parts.push(`del cliente ${q(cliente)}`);
  return parts.join(", ");
}

function subject(table: string, fields: AuditField[]) {
  return [noun(table), identity(table, fields), place(table, fields)].filter(Boolean).join(" ");
}

function hoursWhere(fields: AuditField[]) {
  const persona = q(pick(fields, "Persona")) ?? "alguien";
  const proyecto = pick(fields, "Proyecto") ?? pick(fields, "Etiqueta de proyecto");
  const etiqueta = pick(fields, "Etiqueta de proyecto");
  const mes = pick(fields, "Mes");
  const donde = proyecto
    ? etiqueta && etiqueta !== proyecto
      ? `${q(proyecto)} (etiqueta ${q(etiqueta)})`
      : q(proyecto)
    : "un proyecto sin nombre";
  return `${persona} en ${donde}${mes ? `, ${mes}` : ""}`;
}

function changeBit(field: AuditField) {
  if (field.value.startsWith("se quitó ")) {
    const previous = field.value.slice("se quitó ".length);
    return `quitó ${field.label.toLowerCase()} (estaba ${q(previous)})`;
  }
  const parts = field.value.split(" → ");
  if (parts.length === 2) return `cambió ${field.label.toLowerCase()} de ${q(parts[0])} a ${q(parts[1])}`;
  return `dejó ${field.label.toLowerCase()} en ${q(field.value)}`;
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
    else if (prev && !next) diff.push({ label, value: `se quitó ${prev}` });
  }
  return diff;
}

function turnedOff(field: AuditField) {
  return field.value.startsWith("se quitó") || field.value.endsWith("→ no");
}

function describeInsert(table: string, after: AuditField[]) {
  if (table === "assignments") {
    const persona = q(pick(after, "Persona")) ?? "alguien";
    const rol = q(pick(after, "Rol")) ?? "un rol";
    const donde = place(table, after);
    return `Asignó a ${persona} como ${rol}${donde ? ` ${donde}` : ""}.`;
  }
  if (table === "timeline_week_tasks") {
    const donde = place(table, after);
    return `Puso la tarea ${q(pick(after, "Tarea")) ?? "sin nombre"}${donde ? ` ${donde}` : ""}.`;
  }
  if (table === "person_roles") {
    return `Sumó el rol ${q(pick(after, "Rol")) ?? "sin nombre"} a ${q(pick(after, "Persona")) ?? "una persona"}.`;
  }
  if (table === "task_roles") {
    return `Asoció el rol ${q(pick(after, "Rol")) ?? "sin nombre"} a la tarea ${q(pick(after, "Tarea")) ?? "sin nombre"}.`;
  }
  if (table === "time_entries") {
    const horas = pick(after, "Horas") ?? "?";
    return `Anotó ${horas} h de ${hoursWhere(after)}.`;
  }
  if (table === "person_project_budgets") {
    const horas = pick(after, "Horas") ?? pick(after, "Horas presupuestadas") ?? "0";
    return `Dejó un presupuesto de ${horas} h para ${hoursWhere(after)}.`;
  }
  const extras = after
    .filter((field) => !IDENTITY_LABELS.has(field.label))
    .slice(0, 5)
    .map((field) => `${field.label.toLowerCase()} ${q(field.value)}`);
  const base = `Creó ${subject(table, after)}`;
  return extras.length ? `${base}: ${extras.join(", ")}.` : `${base}.`;
}

function describeDelete(table: string, before: AuditField[]) {
  if (table === "assignments") {
    const persona = q(pick(before, "Persona")) ?? "alguien";
    const rol = pick(before, "Rol");
    const donde = place(table, before);
    return `Quitó a ${persona}${rol ? ` como ${q(rol)}` : ""}${donde ? ` ${donde}` : ""}.`;
  }
  if (table === "timeline_week_tasks") {
    const semana = pick(before, "Semana");
    const workstream = pick(before, "Workstream");
    const proyecto = pick(before, "Proyecto");
    const donde = [
      semana ? `de la semana del ${semana}` : null,
      workstream ? `del workstream ${q(workstream)}` : null,
      proyecto ? `del proyecto ${q(proyecto)}` : null,
    ]
      .filter(Boolean)
      .join(" ");
    return `Sacó la tarea ${q(pick(before, "Tarea")) ?? "sin nombre"}${donde ? ` ${donde}` : ""}.`;
  }
  if (table === "person_roles") {
    return `Quitó el rol ${q(pick(before, "Rol")) ?? "sin nombre"} de ${q(pick(before, "Persona")) ?? "una persona"}.`;
  }
  if (table === "task_roles") {
    return `Sacó el rol ${q(pick(before, "Rol")) ?? "sin nombre"} de la tarea ${q(pick(before, "Tarea")) ?? "sin nombre"}.`;
  }
  if (table === "time_entries") {
    const horas = pick(before, "Horas");
    return `Borró ${horas ? `${horas} h de ` : "las horas de "}${hoursWhere(before)}.`;
  }
  return `Borró ${subject(table, before)}.`;
}

function describeUpdate(table: string, before: AuditField[], after: AuditField[]) {
  const diffs = diffFields(before, after);
  const fields = after.length ? after : before;
  const who = subject(table, fields);
  if (!diffs.length) return `Actualizó ${who}, sin un cambio visible.`;

  const only = diffs.length === 1 ? diffs[0] : null;
  if (only?.label === "Oculto") {
    const nombre = q(pick(fields, "Nombre")) ?? "una persona";
    return turnedOff(only) ? `Volvió a mostrar a ${nombre}.` : `Ocultó a ${nombre}.`;
  }
  if (only?.label === "Archivado") {
    return turnedOff(only) ? `Volvió a activar ${who}.` : `Archivó ${who}.`;
  }
  if (only?.label === "Facturado") {
    return turnedOff(only) ? `Desmarcó la facturación de ${who}.` : `Marcó como facturado ${who}.`;
  }
  if (only?.label === "Permiso") {
    const mail = pick(after, "Mail") ?? pick(before, "Mail") ?? "un usuario";
    return `Cambió el permiso de ${mail}: ${changeBit(only)}.`;
  }
  if (only?.label === "Nombre" && (table === "people" || table === "projects" || table === "workstreams" || table === "roles" || table === "tasks")) {
    return `Renombró ${who}: ${changeBit(only)}.`;
  }
  if (only?.label === "Estado" && (table === "projects" || table === "workstreams")) {
    const parts = only.value.split(" → ");
    if (parts.length === 2) return `Pasó ${who} de ${parts[0]} a ${parts[1]}.`;
  }
  if (table === "time_entries" && diffs.every((field) => field.label === "Horas")) {
    return `Cambió las horas de ${hoursWhere(fields)}: ${changeBit(diffs[0])}.`;
  }
  return `Editó ${who}: ${diffs.map(changeBit).join("; ")}.`;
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
  const cliente = payloadText(payload, "new_client_name") ?? pick(humanizeRecord(payload, lookups), "Cliente");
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
  const tareas = pick(humanizeRecord(payload, lookups), "Tareas");
  const roles = pick(humanizeRecord(payload, lookups), "Roles");

  switch (action) {
    case "page.view":
      return null;
    case "projects.create":
      return `Creó el proyecto ${q(nombre) ?? "sin nombre"}${codigo ? ` (${codigo})` : ""}${cliente ? ` para el cliente ${q(cliente)}` : ""}${estado ? `, en estado ${estado}` : ""}.`;
    case "projects.update":
      return `Guardó la ficha del proyecto ${q(nombre) ?? q(resourceName) ?? "sin nombre"}${codigo ? ` (${codigo})` : ""}.`;
    case "projects.update_status":
      return `Pasó el proyecto ${q(resourceName) ?? q(codigo) ?? "sin nombre"} a ${estado || "otro estado"}.`;
    case "projects.confirm":
      return `Confirmó el proyecto ${q(resourceName) ?? "sin nombre"} y lo sumó a la planilla de horas.`;
    case "projects.import_ficha":
      return `Apretó «Importar de ficha spreadsheet» en el proyecto ${q(resourceName) ?? "sin nombre"}.`;
    case "projects.file_retention_resolve": {
      const resolution = prettyValue("resolution", payloadText(payload, "resolution") ?? "");
      return resolution === "no aplica"
        ? `Marcó como no aplica la retención de archivos del proyecto ${q(resourceName) ?? "sin nombre"}.`
        : `Marcó como hecha la retención de archivos del proyecto ${q(resourceName) ?? "sin nombre"}.`;
    }
    case "workstreams.create":
      return `Creó el workstream ${q(payloadText(payload, "workstream_name") ?? nombre) ?? "sin nombre"} en el proyecto ${q(proyecto) ?? "sin nombre"}${estado ? `, en estado ${estado}` : ""}.`;
    case "workstreams.update":
      return `Editó el workstream ${q(nombre) ?? q(resourceName) ?? "sin nombre"}${estado ? ` y lo dejó en ${estado}` : ""}.`;
    case "workstreams.update_status":
      return `Pasó el workstream ${q(resourceName) ?? "sin nombre"} a ${estado || "otro estado"}.`;
    case "workstreams.add_assignment":
      return `Asignó a ${q(persona) ?? "alguien"} como ${q(pick(humanizeRecord(payload, lookups), "Rol")) ?? "un rol"} en el workstream ${q(resourceName) ?? "sin nombre"}.`;
    case "workstreams.remove_assignment":
      return `Quitó una asignación del workstream ${q(resourceName) ?? "sin nombre"}.`;
    case "timeline.set_week_tasks":
      return `Dejó la semana del ${semana ? formatDay(semana) : "sin fecha"} del workstream ${q(resourceName) ?? "sin nombre"} ${tareas ? `con las tareas ${tareas}` : "sin tareas"}.`;
    case "catalog.upsert_person":
      return hasValue(payload, "id")
        ? `Editó a la persona ${q(nombre) ?? q(resourceName) ?? "sin nombre"}${roles ? `, con los roles ${roles}` : ""}.`
        : `Sumó a la persona ${q(nombre) ?? "sin nombre"}${roles ? `, con los roles ${roles}` : ""}.`;
    case "catalog.rename_person":
      return `Cambió el nombre de la persona a ${q(nombre) ?? "sin nombre"}.`;
    case "catalog.set_person_hidden":
      return prettyValue("hidden", asText(payload.hidden) ?? "") === "sí"
        ? `Ocultó a ${q(resourceName) ?? q(persona) ?? "una persona"}.`
        : `Volvió a mostrar a ${q(resourceName) ?? q(persona) ?? "una persona"}.`;
    case "catalog.upsert_role":
      return `${hasValue(payload, "id") ? "Editó" : "Creó"} el rol ${q(nombre) ?? "sin nombre"}${tareas ? `, con las tareas ${tareas}` : ""}.`;
    case "catalog.archive_role":
      return `Archivó el rol ${q(resourceName) ?? "sin nombre"}.`;
    case "catalog.upsert_task":
      return `${hasValue(payload, "id") ? "Editó" : "Creó"} la tarea ${q(nombre) ?? "sin nombre"}${roles ? `, para los roles ${roles}` : ""}.`;
    case "catalog.archive_task":
      return `Archivó la tarea ${q(resourceName) ?? "sin nombre"}.`;
    case "users.add_user":
      return `Sumó a ${mail ?? "un usuario"} como ${permiso || "Lector"}${persona ? `, vinculado a ${q(persona)}` : ""}.`;
    case "users.set_role":
      return `Cambió el permiso de ${mail ?? resourceName ?? "un usuario"} a ${permiso || "otro permiso"}.`;
    case "users.set_person":
      return persona
        ? `Vinculó a ${mail ?? resourceName ?? "un usuario"} con la persona ${q(persona)}.`
        : `Desvinculó a ${mail ?? resourceName ?? "un usuario"} de su persona.`;
    case "users.add_editor":
      return `Invitó a ${mail ?? "un usuario"} como editor.`;
    case "deliverables.create":
      return `Creó el entregable ${q(descripcion) ?? "sin descripción"}${tipo ? ` (${tipo})` : ""} en el workstream ${q(resourceName) ?? "sin nombre"}.`;
    case "deliverables.update":
      return `Editó el entregable ${q(descripcion) ?? q(resourceName) ?? "sin descripción"}${tipo ? ` (${tipo})` : ""}.`;
    case "deliverables.archive":
      return `Archivó el entregable ${q(resourceName) ?? "sin nombre"}.`;
    case "deliverables.set_invoiced":
      return prettyValue("invoiced", asText(payload.invoiced) ?? "") === "sí"
        ? `Marcó como facturado el entregable ${q(resourceName) ?? "sin nombre"}.`
        : `Desmarcó la facturación del entregable ${q(resourceName) ?? "sin nombre"}.`;
    case "hours.update_month":
      return `Cargó ${payloadText(payload, "hours") ?? "?"} h de ${q(persona) ?? "alguien"} en ${q(payloadText(payload, "project")) ?? "un proyecto"}${payloadText(payload, "month") ? ` para ${formatMonth(payloadText(payload, "month") ?? "")}` : ""}.`;
    case "hours.update_budget":
      return `Dejó el presupuesto de ${q(persona) ?? "alguien"} en ${q(payloadText(payload, "project")) ?? "un proyecto"} en ${payloadText(payload, "hours") ?? "0"} h.`;
    case "hours.add_person":
      return `Sumó a ${q(persona) ?? "alguien"} en las horas de ${q(payloadText(payload, "project")) ?? "un proyecto"}.`;
    case "hours.update_status":
      return `Pasó ${q(payloadText(payload, "project")) ?? "un proyecto"} a ${payloadText(payload, "status") ?? "sin estado"}.`;
    case "hours.merge_projects": {
      const { from, to } = hoursMergeEnds(payload);
      return `Unificó las horas de ${q(from) ?? "un proyecto"} con ${q(to) ?? "otro"}.`;
    }
    case "hours.link_project_alias":
      return `Vinculó ${q(payloadText(payload, "alias") ?? payloadText(payload, "raw_project_label")) ?? "un nombre"} a las horas del proyecto ${q(proyecto) ?? "sin nombre"}.`;
    case "hours.unlink_project_alias":
      return `Quitó un vínculo de horas del proyecto ${q(resourceName) ?? q(proyecto) ?? "sin nombre"}.`;
    case "hours.load_drive_file":
      return `Apretó «Cargar» en el archivo ${q(resourceName) ?? "de horas"}.`;
    case "hours.skip_drive_file":
      return `Apretó «Skip» en el archivo ${q(resourceName) ?? "de horas"}.`;
    case "hours.import_sheet":
      return payloadText(payload, "entriesUpserted")
        ? `Apretó «Pisar tabla de horas»: ${payloadText(payload, "entriesUpserted")} filas de horas.`
        : "Apretó «Pisar tabla de horas».";
    case "hours.register_drive_files":
      return payloadText(payload, "upserted")
        ? `Apretó «Actualizar estado CSVs» y actualizó ${payloadText(payload, "upserted")} archivos.`
        : "Apretó «Actualizar estado CSVs».";
    case "drive.connect":
      return "Conectó Google Drive.";
    case "drive.disconnect":
      return "Desconectó Google Drive.";
    case "audit.revert":
      return "Revirtió un cambio desde el log.";
    case "auth.login_failed":
      return `Falló el ingreso${mail ? ` de ${mail}` : ""}.`;
    default: {
      const fields = humanizeRecord(payload, lookups).slice(0, 6);
      if (!fields.length) return resourceName ? `Hizo un cambio en ${q(resourceName)}.` : "Hizo un cambio.";
      const detalle = fields.map((field) => `${field.label.toLowerCase()} ${q(field.value)}`).join(", ");
      return resourceName ? `En ${q(resourceName)}: ${detalle}.` : `${detalle.charAt(0).toUpperCase()}${detalle.slice(1)}.`;
    }
  }
}

const BUTTON_LABEL: Record<string, string> = {
  "projects.create": "Crear proyecto",
  "projects.update": "Guardar",
  "projects.update_status": "Estado del proyecto",
  "projects.confirm": "Confirmado",
  "projects.import_ficha": "Importar de ficha spreadsheet",
  "projects.add_contact": "Agregar contacto",
  "projects.remove_contact": "Quitar contacto",
  "workstreams.create": "Agregar workstream",
  "workstreams.update": "Guardar workstream",
  "workstreams.update_status": "Estado del workstream",
  "workstreams.add_assignment": "Asignar",
  "workstreams.remove_assignment": "Quitar rol",
  "timeline.set_week_tasks": "Tareas de la semana",
  "catalog.upsert_person": "Guardar persona",
  "catalog.rename_person": "Guardar persona",
  "catalog.upsert_role": "Agregar rol",
  "catalog.archive_role": "Eliminar rol",
  "catalog.upsert_task": "Guardar tarea",
  "catalog.archive_task": "Eliminar tarea",
  "users.add_user": "Agregar usuario",
  "users.add_editor": "Agregar usuario",
  "users.set_role": "Permiso",
  "users.set_person": "Vincular persona",
  "deliverables.create": "Guardar entregable",
  "deliverables.update": "Guardar entregable",
  "deliverables.archive": "Archivar",
  "deliverables.set_invoiced": "Facturado",
  "hours.load_drive_file": "Cargar",
  "hours.skip_drive_file": "Skip",
  "hours.link_project_alias": "Vínculo de horas",
  "hours.unlink_project_alias": "Quitar vínculo de horas",
  "hours.update_budget": "Guardar presupuesto",
  "hours.update_month": "Guardar horas",
  "hours.add_person": "Guardar",
  "hours.update_status": "Estado",
  "hours.merge_projects": "Unificar horas",
  "hours.import_sheet": "Pisar tabla de horas",
  "hours.register_drive_files": "Actualizar estado CSVs",
  "drive.connect": "Conectar mi cuenta de Google",
  "drive.disconnect": "Desconectar Drive",
  "audit.revert": "Revertir",
  "auth.login_failed": "Ingreso fallido",
};

const DB_NOUN: Record<string, [string, string]> = {
  projects: ["proyecto", "proyectos"],
  workstreams: ["workstream", "workstreams"],
  people: ["persona", "personas"],
  roles: ["rol", "roles"],
  tasks: ["tarea", "tareas"],
  assignments: ["asignación", "asignaciones"],
  clients: ["cliente", "clientes"],
  deliverables: ["entregable", "entregables"],
  project_contacts: ["contacto", "contactos"],
  timeline_weeks: ["semana del timeline", "semanas del timeline"],
  timeline_week_tasks: ["tarea de la semana", "tareas de la semana"],
  profiles: ["usuario", "usuarios"],
  app_emails: ["usuario", "usuarios"],
  time_entries: ["fila de horas", "filas de horas"],
  person_project_budgets: ["presupuesto", "presupuestos"],
  project_aliases: ["alias", "aliases"],
  drive_hours_files: ["archivo de horas", "archivos de horas"],
  hours_project_statuses: ["estado de horas", "estados de horas"],
  rms_institutions: ["institución", "instituciones"],
  rms_proposals: ["propuesta", "propuestas"],
  rms_contacts: ["contacto RMS", "contactos RMS"],
  rms_rfp_sources: ["fuente de RFP", "fuentes de RFP"],
  hours_label_redirects: ["redirección de horas", "redirecciones de horas"],
  person_roles: ["rol de persona", "roles de persona"],
  task_roles: ["rol de tarea", "roles de tarea"],
};

export type AuditKind = "vista" | "modificacion";

export function auditKind(action: string): AuditKind {
  return action === "page.view" ? "vista" : "modificacion";
}

export function auditKindLabel(kind: AuditKind) {
  return kind === "vista" ? "Vista" : "Modificación";
}

function viewTitle(path: string | null) {
  const clean = (path ?? "").split("?")[0];
  if (!clean || clean === "/") return "Abrió Timeline";
  if (clean === "/timeline") return "Abrió Timeline";
  if (clean === "/proyectos") return "Abrió Lista de proyectos";
  if (clean === "/proyectos/nuevo") return "Abrió Nuevo proyecto";
  if (clean.startsWith("/proyectos/")) return "Abrió una ficha de proyecto";
  if (clean.startsWith("/workstreams/")) return "Abrió un workstream";
  if (clean === "/personas") return "Abrió Personas";
  if (clean === "/carga") return "Abrió Workload";
  if (clean === "/tareas") return "Abrió Tareas";
  if (clean === "/roles") return "Abrió Roles";
  if (clean === "/staff") return "Abrió Entregables";
  if (clean === "/horas") return "Abrió Tabla de horas";
  if (clean === "/horas/sync") return "Abrió Sync de horas";
  if (clean === "/usuarios") return "Abrió Usuarios";
  if (clean === "/log") return "Abrió Logs";
  if (clean.startsWith("/integraciones")) return "Abrió Sync de horas";
  return `Abrió ${clean}`;
}

export function auditActionTitle(
  action: string,
  path?: string | null,
  payload?: unknown,
) {
  if (action === "page.view") return viewTitle(path ?? null);
  const record = isRecord(payload) ? payload : {};
  if (action === "projects.file_retention_resolve") {
    const resolution = prettyValue("resolution", payloadText(record, "resolution") ?? "");
    return resolution === "no aplica" ? "No aplica" : "Ya ordené los archivos";
  }
  if (action === "catalog.set_person_hidden") {
    return prettyValue("hidden", asText(record.hidden) ?? "") === "sí" ? "Ocultar" : "Mostrar";
  }
  if (action === "hours.merge_projects") {
    const { from, to } = hoursMergeEnds(record);
    if (from && to) return `Unificar ${from} con ${to}`;
    return "Unificar horas";
  }
  if (BUTTON_LABEL[action]) return BUTTON_LABEL[action];
  const db = action.match(/^db\.(insert|update|delete)\.(.+)$/);
  if (db) {
    const verb = db[1] === "insert" ? "Agregó" : db[1] === "delete" ? "Borró" : "Actualizó";
    const noun = DB_NOUN[db[2]]?.[1] ?? db[2].replaceAll("_", " ");
    return `${verb} ${noun}`;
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
) {
  if (count > 1) {
    const db = input.action.match(/^db\.(insert|update|delete)\.(.+)$/);
    if (db) {
      const verb = db[1] === "insert" ? "Sumó" : db[1] === "delete" ? "Borró" : "Actualizó";
      const noun = DB_NOUN[db[2]]?.[1] ?? db[2].replaceAll("_", " ");
      const sentence = `${verb} ${count} ${noun} en una sola acción.`;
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
  const lead = `No se pudo: ${attempt.charAt(0).toLowerCase()}${attempt.slice(1)}`;
  return reason ? `${lead}. Motivo: ${reason}` : `${lead}.`;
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
) {
  const payload = isRecord(input.payload) ? input.payload : {};
  let sentence =
    input.action === "page.view"
      ? `Abrió ${input.path || "una página"}.`
      : describeDb(input.action, payload, lookups) ??
        describeApp(input.action, payload, lookups, input.resourceName ?? null);
  if (!sentence) sentence = "Hizo un cambio.";
  if (input.ok === false && input.action === "hours.merge_projects") {
    const { from, to } = hoursMergeEnds(payload);
    const what = `unificar las horas de ${q(from) ?? "un proyecto"} con ${q(to) ?? "otro"}`;
    const reason = readableAuditError(input.error);
    return reason ? `No se pudo ${what}. Motivo: ${reason}` : `No se pudo ${what}.`;
  }
  if (input.ok === false) return failedAuditSentence(sentence, input.error);
  return sentence;
}
