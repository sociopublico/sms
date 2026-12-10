import { fill } from "@/lib/i18n/fill";
import { projectAliasKey } from "@/lib/toggl-import";

export type HoursLabelRedirect = {
  client: string;
  project: string;
};

export function redirectMapFromRows(
  rows: {
    source_normalized: string;
    target_client_label: string;
    target_project_label: string;
  }[],
) {
  const map = new Map<string, HoursLabelRedirect>();
  for (const row of rows) {
    map.set(row.source_normalized, {
      client: row.target_client_label,
      project: row.target_project_label,
    });
  }
  return map;
}

/** Sigue alias p1 → p2 hasta el destino final, sin cadenas circulares. */
export function resolveHoursLabel(
  client: string,
  project: string,
  redirects: Map<string, HoursLabelRedirect>,
) {
  const seen = new Set<string>();
  let currentClient = client;
  let currentProject = project;
  for (let step = 0; step < 20; step += 1) {
    const key = projectAliasKey(currentClient, currentProject);
    if (seen.has(key)) break;
    seen.add(key);
    const next = redirects.get(key);
    if (!next) break;
    currentClient = next.client;
    currentProject = next.project;
  }
  return { client: currentClient, project: currentProject };
}

export function tallyLoadedProjects(rows: { name: string; known: boolean }[]) {
  const known = new Set<string>();
  const unknown = new Set<string>();
  for (const row of rows) {
    const name = row.name.trim();
    if (!name) continue;
    if (row.known) known.add(name);
    else unknown.add(name);
  }
  for (const name of unknown) known.delete(name);
  return {
    known: known.size,
    unknown: [...unknown].sort((a, b) => a.localeCompare(b, "es")),
  };
}

export function formatHoursLoadNotice(
  known: number,
  unknown: string[],
  copy: {
    loadedOne: string;
    loadedMany: string;
    unknownOne: string;
    unknownMany: string;
  },
) {
  const loaded = known === 1 ? copy.loadedOne : fill(copy.loadedMany, { count: known });
  if (unknown.length === 0) return loaded;
  const unknownPhrase = unknown.length === 1 ? copy.unknownOne : fill(copy.unknownMany, { count: unknown.length });
  return `${loaded}, ${unknownPhrase}: ${unknown.join(", ")}`;
}
