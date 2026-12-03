/**
 * ID de contrato usable en la URL:
 * `{Cliente}_{Nombre}_{yyyy-mm}` o `InternoSocio_{Nombre}_{yyyy-mm}`.
 * Sin el mes, o con otra forma, la ficha sigue en el id interno.
 */
const COMPLETE_PROJECT_CODE =
  /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*_[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*_\d{4}-\d{2}$/;

export function isCompleteProjectCode(code: string | null | undefined) {
  const value = code?.trim() ?? "";
  return COMPLETE_PROJECT_CODE.test(value);
}

export function projectSlug(project: { id: string; code: string | null | undefined }) {
  const code = project.code?.trim() ?? "";
  return isCompleteProjectCode(code) ? code : project.id;
}

export function projectPath(project: { id: string; code: string | null | undefined }) {
  return `/proyectos/${projectSlug(project)}`;
}
