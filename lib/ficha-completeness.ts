export type FichaCompletenessInput = {
  name: string | null;
  code: string | null;
  kind: string;
  clientName: string | null;
  partner: string | null;
  contract_signed_on: string | null;
  proposal_url: string | null;
  drive_folder_url: string | null;
  planned_duration: string | null;
  kickoff_on: string | null;
  end_on: string | null;
  payment_schedule: string | null;
  billing_point: string | null;
};

/** Campos de la pestaña Proyecto de la ficha. Comentarios y contactos pueden ir vacíos. */
export function fichaIncomplete(project: FichaCompletenessInput) {
  const client = project.kind === "internal" ? "interno" : project.clientName;
  return [
    project.name,
    project.code,
    client,
    project.partner,
    project.contract_signed_on,
    project.proposal_url,
    project.drive_folder_url,
    project.planned_duration,
    project.kickoff_on,
    project.end_on,
    project.payment_schedule,
    project.billing_point,
  ].some((value) => !value?.trim());
}
