export function fill(
  template: string,
  vars: Record<string, string | number | null | undefined> = {},
) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = vars[key];
    return value == null ? "" : String(value);
  });
}
