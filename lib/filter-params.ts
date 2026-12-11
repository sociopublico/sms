/** Valor de URL para un filtro multi con todo deseleccionado. */
export const FILTER_NONE = "__none__";

/** null = sin filtro (todo). [] = nada seleccionado. */
export function listParam(value: string | undefined) {
  if (!value) return null;
  if (value === FILTER_NONE) return [];
  const list = value.split(",").map((item) => item.trim()).filter(Boolean);
  return list.length ? list : null;
}
