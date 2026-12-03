export type HoursStatusBucket = "activo" | "terminado" | "sin";

const RANK: Record<HoursStatusBucket, number> = {
  activo: 0,
  terminado: 1,
  sin: 2,
};

export function hoursStatusBucket(status: string): HoursStatusBucket {
  const value = status.trim().toLowerCase();
  if (value === "activo") return "activo";
  if (value === "terminado") return "terminado";
  return "sin";
}

export function hoursStatusLabel(status: string) {
  const bucket = hoursStatusBucket(status);
  if (bucket === "activo") return "Activo";
  if (bucket === "terminado") return "Terminado";
  return "Sin estado";
}

export function hoursStatusRank(status: string) {
  return RANK[hoursStatusBucket(status)];
}

/** Valor guardado: Activo, Terminado o vacío (sin estado, incluido el texto "Estado"). */
export function hoursStatusStored(status: string) {
  const bucket = hoursStatusBucket(status);
  if (bucket === "activo") return "Activo";
  if (bucket === "terminado") return "Terminado";
  return "";
}

/** Si uno no tiene estado, queda el del otro. Si los dos tienen, queda el del destino. */
export function preferHoursStatus(target: string, source: string) {
  return hoursStatusStored(target) || hoursStatusStored(source);
}
