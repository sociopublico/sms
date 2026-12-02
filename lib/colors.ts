export const TASK_COLORS = [
  "#68E299",
  "#BEF6D4",
  "#208FFF",
  "#ABE2FF",
  "#FFFF00",
  "#FEF59C",
  "#FF753A",
  "#FFAA8D",
  "#FF75BC",
  "#FFADD7",
  "#8A5BFF",
  "#C1BBFF",
  "#83DB54",
  "#CBF7A9",
] as const;

export function isPaletteColor(value: string) {
  return TASK_COLORS.some((c) => c.toLowerCase() === value.toLowerCase());
}
