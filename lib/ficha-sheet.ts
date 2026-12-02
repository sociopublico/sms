import { unzip } from "@/lib/xlsx-lite";

export type FichaCell = { text: string; href?: string };

export type ParsedFichaProject = {
  name: string;
  code: string;
  client: string;
  partner: string;
  contractSignedOn: string;
  proposalUrl: string;
  driveFolderUrl: string;
  plannedDuration: string;
  kickoffOn: string;
  endOn: string;
  paymentSchedule: string;
  billingPoint: "spuy" | "spar" | "";
  comments: string;
};

export type ParsedFichaContact = {
  name: string;
  contactType: string;
  jobTitle: string;
  email: string;
  phone: string;
  comment: string;
};

export type ParsedFichaDeliverable = {
  kind: "product" | "hours";
  description: string;
  triggersInvoice: boolean;
  invoicePercent: number;
  deliveryOn: string | null;
  url: string | null;
  invoiced: boolean;
  sortOrder: number;
};

export type ParsedFichaTeamMember = {
  personName: string;
  roleName: string;
};

export type ParsedFicha = {
  project: ParsedFichaProject;
  contacts: ParsedFichaContact[];
  deliverables: ParsedFichaDeliverable[];
  team: ParsedFichaTeamMember[];
};

type SheetGrid = Map<string, FichaCell>;

export function spreadsheetIdFromUrl(url: string) {
  const match = url.trim().match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match?.[1] ?? null;
}

export function parseFichaWorkbook(data: Buffer): ParsedFicha {
  const files = unzip(data);
  const strings = readSharedStrings(text(files, "xl/sharedStrings.xml"));
  const workbook = text(files, "xl/workbook.xml");
  const rels = text(files, "xl/_rels/workbook.xml.rels");
  const sheets = new Map<string, SheetGrid>();
  for (const sheet of workbookSheets(workbook, rels)) {
    const path = sheet.path.startsWith("xl/") ? sheet.path : `xl/${sheet.path.replace(/^\//, "")}`;
    const grid = readSheet(text(files, path), strings, text(files, relsPath(path)));
    sheets.set(norm(sheet.name), grid);
  }

  const projectSheet = sheets.get("proyecto");
  if (!projectSheet) throw new Error("La ficha no tiene la pestaña Proyecto.");

  return {
    project: readProject(projectSheet),
    contacts: readContacts(sheets.get("contactos cliente")),
    deliverables: readDeliverables(sheets.get("entregables")),
    team: readTeam(sheets.get("equipo socio")),
  };
}

export async function downloadSpreadsheetXlsx(fileId: string, accessToken: string | null) {
  if (accessToken) {
    try {
      const url = new URL(`https://www.googleapis.com/drive/v3/files/${fileId}/export`);
      url.searchParams.set(
        "mimeType",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
    } catch {
      // Si Drive no responde, se intenta el export público.
    }
  }

  const pub = await fetch(`https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx`, {
    redirect: "follow",
  });
  if (!pub.ok) {
    throw new Error(
      "No pude leer esa ficha. Compartila con la cuenta de Google conectada en Sync de horas, o usá un link público.",
    );
  }
  const bytes = Buffer.from(await pub.arrayBuffer());
  if (bytes.length < 4 || bytes.subarray(0, 2).toString() !== "PK") {
    throw new Error(
      "No pude leer esa ficha. Compartila con la cuenta de Google conectada en Sync de horas, o usá un link público.",
    );
  }
  return bytes;
}

function text(files: Map<string, Buffer>, path: string) {
  return files.get(path)?.toString("utf8") ?? "";
}

function relsPath(sheetPath: string) {
  const name = sheetPath.split("/").pop() ?? "";
  return `xl/worksheets/_rels/${name}.rels`;
}

function norm(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function decodeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

function tagAttrs(source: string) {
  const out: Record<string, string> = {};
  for (const match of source.matchAll(/([\w:]+)="([^"]*)"/g)) {
    out[match[1]] = decodeXml(match[2]);
  }
  return out;
}

function readSharedStrings(xml: string) {
  const out: string[] = [];
  for (const match of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const parts = [...match[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXml(part[1]));
    out.push(parts.join(""));
  }
  return out;
}

function workbookSheets(workbookXml: string, relsXml: string) {
  const rels = new Map<string, string>();
  for (const match of relsXml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const attrs = tagAttrs(match[1]);
    if (attrs.Id && attrs.Target) rels.set(attrs.Id, attrs.Target);
  }
  const sheets: { name: string; path: string }[] = [];
  for (const match of workbookXml.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const attrs = tagAttrs(match[1]);
    const id = attrs["r:id"];
    const target = id ? rels.get(id) : undefined;
    if (attrs.name && target) sheets.push({ name: attrs.name, path: target });
  }
  return sheets;
}

function readSheet(xml: string, strings: string[], relsXml: string): SheetGrid {
  const rels = new Map<string, string>();
  for (const match of relsXml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const attrs = tagAttrs(match[1]);
    if (attrs.Id && attrs.Target && attrs.TargetMode === "External") rels.set(attrs.Id, attrs.Target);
  }
  const links = new Map<string, string>();
  for (const match of xml.matchAll(/<hyperlink\b([^>]*)\/?>/g)) {
    const attrs = tagAttrs(match[1]);
    const href = attrs["r:id"] ? rels.get(attrs["r:id"]) : undefined;
    if (attrs.ref && href) links.set(attrs.ref, href);
  }

  const cells: SheetGrid = new Map();
  for (const match of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = tagAttrs(match[1]);
    if (!attrs.r) continue;
    const body = match[2] ?? "";
    const value = body.match(/<v[^>]*>([\s\S]*?)<\/v>/);
    let text = value ? decodeXml(value[1]) : "";
    if (attrs.t === "s" && text) text = strings[Number(text)] ?? "";
    if (attrs.t === "inlineStr") {
      text = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXml(part[1])).join("");
    }
    const href = links.get(attrs.r);
    cells.set(attrs.r, href ? { text: text.trim(), href } : { text: text.trim() });
  }
  return cells;
}

function splitRef(ref: string) {
  const match = ref.match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  return { col: match[1], row: Number(match[2]) };
}

function cell(grid: SheetGrid, col: string, row: number) {
  return grid.get(`${col}${row}`);
}

function rowsOf(grid: SheetGrid) {
  let max = 0;
  for (const ref of grid.keys()) {
    const pos = splitRef(ref);
    if (pos && pos.row > max) max = pos.row;
  }
  return max;
}

function httpUrl(cellValue: FichaCell | undefined) {
  const href = cellValue?.href?.trim() ?? "";
  if (/^https?:\/\//i.test(href)) return href;
  const text = cellValue?.text.trim() ?? "";
  if (/^https?:\/\//i.test(text)) return text;
  return "";
}

export function sheetDate(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  const serial = Number(trimmed);
  if (Number.isFinite(serial) && serial > 20000 && serial < 80000) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  return "";
}

function yes(raw: string) {
  const value = norm(raw);
  return value === "si" || value === "1" || value === "true" || value === "yes" || value === "x";
}

function percentFromSheet(raw: string) {
  const num = Number(raw.trim().replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) return 0;
  const value = num <= 1 ? num * 100 : num;
  return Math.round(value * 100) / 100;
}

function readProject(grid: SheetGrid): ParsedFichaProject {
  const project: ParsedFichaProject = {
    name: "",
    code: "",
    client: "",
    partner: "",
    contractSignedOn: "",
    proposalUrl: "",
    driveFolderUrl: "",
    plannedDuration: "",
    kickoffOn: "",
    endOn: "",
    paymentSchedule: "",
    billingPoint: "",
    comments: "",
  };
  const max = rowsOf(grid);
  for (let row = 1; row <= max; row++) {
    const label = norm(cell(grid, "A", row)?.text ?? "");
    const value = cell(grid, "B", row);
    const text = value?.text.trim() ?? "";
    if (!label) continue;
    if (label === "proyecto") project.name = text;
    else if (label === "id de proyecto") project.code = text;
    else if (label === "cliente") project.client = text;
    else if (label === "partner") project.partner = text;
    else if (label.startsWith("fecha firma")) project.contractSignedOn = sheetDate(text);
    else if (label.startsWith("link a la propuesta")) project.proposalUrl = httpUrl(value);
    else if (label.startsWith("carpeta general")) project.driveFolderUrl = httpUrl(value);
    else if (label.startsWith("duracion prevista")) project.plannedDuration = text;
    else if (label.startsWith("fecha de comienzo")) project.kickoffOn = sheetDate(text);
    else if (label.startsWith("fecha de finalizacion")) project.endOn = sheetDate(text);
    else if (label.startsWith("agenda de pagos")) project.paymentSchedule = text;
    else if (label.startsWith("punto de cobro")) {
      const point = norm(text);
      project.billingPoint = point.includes("spar") ? "spar" : point.includes("spuy") ? "spuy" : "";
    } else if (label.startsWith("comentario")) project.comments = text;
  }
  return project;
}

function headerMap(grid: SheetGrid) {
  const map = new Map<string, string>();
  for (const [ref, item] of grid) {
    const pos = splitRef(ref);
    if (!pos || pos.row !== 1) continue;
    const label = norm(item.text);
    if (label) map.set(label, pos.col);
  }
  return map;
}

function col(headers: Map<string, string>, ...names: string[]) {
  for (const name of names) {
    const found = headers.get(name);
    if (found) return found;
  }
  return "";
}

function readContacts(grid: SheetGrid | undefined): ParsedFichaContact[] {
  if (!grid) return [];
  const headers = headerMap(grid);
  const nameCol = col(headers, "nombre");
  if (!nameCol) return [];
  const typeCol = col(headers, "tipo de contacto");
  const jobCol = col(headers, "cargo");
  const emailCol = col(headers, "email");
  const phoneCol = col(headers, "telefono");
  const commentCol = col(headers, "comentario");
  const contacts: ParsedFichaContact[] = [];
  for (let row = 2; row <= rowsOf(grid); row++) {
    const name = cell(grid, nameCol, row)?.text.trim() ?? "";
    if (!name) continue;
    contacts.push({
      name,
      contactType: typeCol ? (cell(grid, typeCol, row)?.text.trim() ?? "") : "",
      jobTitle: jobCol ? (cell(grid, jobCol, row)?.text.trim() ?? "") : "",
      email: emailCol ? (cell(grid, emailCol, row)?.text.trim() ?? "") : "",
      phone: phoneCol ? (cell(grid, phoneCol, row)?.text.trim() ?? "") : "",
      comment: commentCol ? (cell(grid, commentCol, row)?.text.trim() ?? "") : "",
    });
  }
  return contacts;
}

function readDeliverables(grid: SheetGrid | undefined): ParsedFichaDeliverable[] {
  if (!grid) return [];
  const headers = headerMap(grid);
  const descCol = col(headers, "descripcion");
  if (!descCol) return [];
  const kindCol = col(headers, "tipo de entregable");
  const invoiceCol = col(headers, "dispara facturacion");
  const percentCol = col(headers, "porcentaje de facturacion");
  const dateCol = col(headers, "fecha de entrega");
  const linkCol = col(headers, "link al entregable");
  const billedCol = col(headers, "facturado");
  const items: ParsedFichaDeliverable[] = [];
  for (let row = 2; row <= rowsOf(grid); row++) {
    const description = cell(grid, descCol, row)?.text.trim() ?? "";
    if (!description) continue;
    const kindText = norm(kindCol ? (cell(grid, kindCol, row)?.text ?? "") : "");
    const link = linkCol ? cell(grid, linkCol, row) : undefined;
    items.push({
      kind: kindText.startsWith("hora") ? "hours" : "product",
      description,
      triggersInvoice: invoiceCol ? yes(cell(grid, invoiceCol, row)?.text ?? "") : false,
      invoicePercent: percentCol ? percentFromSheet(cell(grid, percentCol, row)?.text ?? "") : 0,
      deliveryOn: dateCol ? sheetDate(cell(grid, dateCol, row)?.text ?? "") || null : null,
      url: httpUrl(link) || null,
      invoiced: billedCol ? yes(cell(grid, billedCol, row)?.text ?? "") : false,
      sortOrder: items.length,
    });
  }
  return items;
}

function readTeam(grid: SheetGrid | undefined): ParsedFichaTeamMember[] {
  if (!grid) return [];
  const headers = headerMap(grid);
  const nameCol = col(headers, "nombre");
  const roleCol = col(headers, "rol");
  if (!nameCol) return [];
  const team: ParsedFichaTeamMember[] = [];
  for (let row = 2; row <= rowsOf(grid); row++) {
    const personName = cell(grid, nameCol, row)?.text.trim() ?? "";
    if (!personName) continue;
    team.push({
      personName,
      roleName: roleCol ? (cell(grid, roleCol, row)?.text.trim() ?? "") : "",
    });
  }
  return team;
}
