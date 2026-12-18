export function filterToggleClass(on: boolean) {
  return on
    ? "border-[var(--borde)] bg-[var(--accion)] text-[var(--accion-texto)]"
    : "border-[var(--borde)] bg-transparent text-[var(--texto)] hover:bg-[var(--hover-fondo)]";
}
