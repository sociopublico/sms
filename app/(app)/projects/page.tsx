import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth";
import { ProjectList } from "@/components/ProjectList";
import { Button } from "@/components/ui/Button";
import { UrlFilterBar } from "@/components/ui/FilterBar";
import { DEFAULT_STATUS_FILTER } from "@/lib/dates";
import { fichaIncomplete } from "@/lib/ficha-completeness";
import { listParam } from "@/lib/filter-params";
import { getI18n } from "@/lib/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";

type ProjectFilters = {
  status?: string;
  client?: string;
  ficha?: string;
  horas?: string;
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<ProjectFilters>;
}) {
  const session = await requireSession();
  const { t } = await getI18n();
  const { status, client, ficha, horas } = await searchParams;
  const statusList = listParam(status);
  const effectiveStatus = statusList ?? [...DEFAULT_STATUS_FILTER];
  const clientList = listParam(client);
  const fichaFilter =
    ficha === "completa" || ficha === "con"
      ? "completa"
      : ficha === "incompleta" || ficha === "sin"
        ? "incompleta"
        : undefined;
  const horasFilter = horas === "con" || horas === "sin" ? horas : undefined;

  const supabase = await createClient();
  let query = supabase
    .from("projects")
    .select(
      "id, code, name, kind, status, client_id, partner, contract_signed_on, proposal_url, drive_folder_url, planned_duration, kickoff_on, end_on, payment_schedule, billing_point, clients(name), workstreams(id, name, status)",
    )
    .order("name");
  if (statusList == null || statusList.length > 0) {
    if (effectiveStatus.length === 1) query = query.eq("status", effectiveStatus[0]);
    else if (effectiveStatus.length > 1) query = query.in("status", effectiveStatus);
  }
  if (clientList?.length === 1) query = query.eq("client_id", clientList[0]);
  else if (clientList && clientList.length > 1) query = query.in("client_id", clientList);

  const [{ data: projects }, { data: aliasRows }, { data: clients }] = await Promise.all([
    query,
    supabase.from("project_aliases").select("project_id").not("project_id", "is", null),
    supabase.from("clients").select("id, name").order("name"),
  ]);

  const projectsWithAlias = new Set(
    (aliasRows ?? []).map((row) => row.project_id).filter((id): id is string => Boolean(id)),
  );

  const mapped = (projects ?? []).map((project) => {
    const clientRow = project.clients as { name: string } | { name: string }[] | null;
    const clientName = Array.isArray(clientRow) ? clientRow[0]?.name : clientRow?.name;
    return {
      id: project.id,
      code: project.code,
      name: project.name?.trim() || "",
      kind: project.kind,
      clientName: clientName ?? "",
      partner: project.partner,
      contract_signed_on: project.contract_signed_on,
      proposal_url: project.proposal_url,
      drive_folder_url: project.drive_folder_url,
      planned_duration: project.planned_duration,
      kickoff_on: project.kickoff_on,
      end_on: project.end_on,
      payment_schedule: project.payment_schedule,
      billing_point: project.billing_point,
      status: project.status,
      hasHoursAlias: projectsWithAlias.has(project.id),
      workstreams: (project.workstreams ?? []).toSorted((a, b) => a.name.localeCompare(b.name, "es")),
    };
  });

  const nothingSelected = statusList?.length === 0 || clientList?.length === 0;
  const filtered = mapped
    .filter((project) => {
      if (nothingSelected) return false;
      if (fichaFilter === "completa" && fichaIncomplete(project)) return false;
      if (fichaFilter === "incompleta" && !fichaIncomplete(project)) return false;
      if (horasFilter === "con" && !project.hasHoursAlias) return false;
      if (horasFilter === "sin" && project.hasHoursAlias) return false;
      return true;
    })
    .sort((a, b) => (a.name || a.code).localeCompare(b.name || b.code, "es"));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.projects.title}
        description={t.projects.description}
        actions={
          session.canCreateProjects ? (
            <Button href="/projects/new" variant="primary">
              {t.projects.new}
            </Button>
          ) : null
        }
      />
      <UrlFilterBar
        basePath="/projects"
        values={{
          status: effectiveStatus,
          client: clientList,
          ficha: fichaFilter ? [fichaFilter] : null,
          horas: horasFilter ? [horasFilter] : null,
        }}
        fields={[
          {
            key: "status",
            label: t.projects.status,
            baseline: [...DEFAULT_STATUS_FILTER],
            options: [
              { value: "en_curso", label: t.status.en_curso },
              { value: "pausado", label: t.status.pausado },
              { value: "mantenimiento", label: t.status.mantenimiento },
              { value: "finalizado", label: t.status.finalizado },
            ],
          },
          {
            key: "client",
            label: t.projects.client,
            options: (clients ?? []).map((item) => ({ value: item.id, label: item.name })),
          },
          {
            key: "ficha",
            label: t.projects.record,
            type: "single",
            options: [
              { value: "completa", label: t.projects.recordComplete },
              { value: "incompleta", label: t.projects.recordIncomplete },
            ],
          },
          {
            key: "horas",
            label: t.projects.hoursLink,
            type: "single",
            options: [
              { value: "con", label: t.projects.withLink },
              { value: "sin", label: t.projects.withoutLink },
            ],
          },
        ]}
      />
      <ProjectList canWrite={session.canEditProjects} projects={filtered} />
    </div>
  );
}
