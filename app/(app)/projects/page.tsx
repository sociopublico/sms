import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth";
import { ProjectList } from "@/components/ProjectList";
import { Button } from "@/components/ui/Button";
import { UrlFilterBar } from "@/components/ui/FilterBar";
import { fichaIncomplete } from "@/lib/ficha-completeness";
import { PageHeader } from "@/components/ui/PageHeader";

function listParam(value: string | undefined) {
  if (!value) return null;
  const list = value.split(",").map((item) => item.trim()).filter(Boolean);
  return list.length ? list : null;
}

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
  const { status, client, ficha, horas } = await searchParams;
  const statusList = listParam(status);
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
  if (statusList?.length === 1) query = query.eq("status", statusList[0]);
  else if (statusList && statusList.length > 1) query = query.in("status", statusList);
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
      workstreams: [...(project.workstreams ?? [])].sort((a, b) => a.name.localeCompare(b.name, "es")),
    };
  });

  const filtered = mapped
    .filter((project) => {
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
        title="Proyectos"
        description="Contrato (ID) con cero o más workstreams."
        actions={
          session.canCreateProjects ? (
            <Button href="/proyectos/nuevo" variant="primary">
              Nuevo proyecto
            </Button>
          ) : null
        }
      />
      <UrlFilterBar
        basePath="/proyectos"
        values={{
          status: statusList,
          client: clientList,
          ficha: fichaFilter ? [fichaFilter] : null,
          horas: horasFilter ? [horasFilter] : null,
        }}
        fields={[
          {
            key: "status",
            label: "Estado",
            options: [
              { value: "en_curso", label: "En curso" },
              { value: "pausado", label: "Pausado" },
              { value: "mantenimiento", label: "Mantenimiento" },
              { value: "finalizado", label: "Finalizado" },
            ],
          },
          {
            key: "client",
            label: "Cliente",
            options: (clients ?? []).map((item) => ({ value: item.id, label: item.name })),
          },
          {
            key: "ficha",
            label: "Ficha",
            type: "single",
            options: [
              { value: "completa", label: "Completa" },
              { value: "incompleta", label: "Incompleta" },
            ],
          },
          {
            key: "horas",
            label: "Vínculo de horas",
            type: "single",
            options: [
              { value: "con", label: "Con vínculo" },
              { value: "sin", label: "Sin vínculo" },
            ],
          },
        ]}
      />
      <ProjectList canWrite={session.canEditProjects} projects={filtered} />
    </div>
  );
}
