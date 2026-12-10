import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { projectPath, projectSlug } from "@/lib/project-path";
import { createClient } from "@/lib/supabase/server";
import { updateProjectStatus, updateWorkstreamStatus } from "../../project-actions";
import { AddWorkstreamSection } from "@/components/AddWorkstreamSection";
import { ConfirmProjectSwitch } from "@/components/ConfirmProjectControl";
import { FileRetentionBanner } from "@/components/FileRetentionBanner";
import { ImportFichaButton } from "@/components/ImportFichaButton";
import { ProjectContacts } from "@/components/ProjectContacts";
import { ProjectEditor } from "@/components/ProjectEditor";
import { ProjectHoursAliases } from "@/components/ProjectHoursAliases";
import { ProjectHoursTable } from "@/components/ProjectHoursTable";
import { ProjectTimeline } from "@/components/ProjectTimeline";
import { WorkstreamDeliverables, type DeliverableItem } from "@/components/WorkstreamDeliverables";
import { WorkstreamTeam, type TeamAssignment } from "@/components/WorkstreamTeam";
import { isFileRetentionPending } from "@/lib/file-retention";
import { fichaIncomplete } from "@/lib/ficha-completeness";
import { Card } from "@/components/ui/Card";
import { FichaIncomplete } from "@/components/ui/FichaMissing";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { StatusSelect } from "@/components/ui/StatusSelect";
import { getI18n } from "@/lib/i18n/server";

function formatDay(iso: string | null | undefined) {
  if (!iso) return null;
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function DocumentIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 shrink-0 ${className}`.trim()} aria-hidden>
      <path
        d="M4.5 2.5h5l2.5 2.5V13.5a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 2.5V5h2.5M6 8.5h4M6 11h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FolderIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 shrink-0 ${className}`.trim()} aria-hidden>
      <path
        d="M2.5 4.5h4l1.25 1.5H13.5a1 1 0 0 1 1 1v5.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type ProjectTab = "ficha" | "entregables" | "horas";

function projectTab(value: string | undefined): ProjectTab {
  if (value === "entregables" || value === "horas") return value;
  return "ficha";
}

function relName<T extends Record<string, unknown>>(
  value: T | T[] | null | undefined,
  key: keyof T,
): string {
  if (!value) return "";
  const row = Array.isArray(value) ? value[0] : value;
  const raw = row?.[key];
  return typeof raw === "string" ? raw : "";
}

function ProjectTabs({
  basePath,
  current,
  labels,
  aria,
}: {
  basePath: string;
  current: ProjectTab;
  labels: { ficha: string; entregables: string; horas: string };
  aria: string;
}) {
  const items: { id: ProjectTab; label: string; href: string }[] = [
    { id: "ficha", label: labels.ficha, href: basePath },
    { id: "entregables", label: labels.entregables, href: `${basePath}?tab=entregables` },
    { id: "horas", label: labels.horas, href: `${basePath}?tab=horas` },
  ];
  return (
    <nav aria-label={aria} className="flex gap-1 border-b border-line">
      {items.map((item) => {
        const on = item.id === current;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              on ? "border-cyan font-medium text-ink" : "border-transparent text-muted hover:text-navy"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function HeaderLink({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: "document" | "folder";
}) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-cyan hover:underline"
      target="_blank"
      rel="noreferrer"
    >
      {icon === "document" ? <DocumentIcon /> : <FolderIcon />}
      {label}
    </a>
  );
}

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; start?: string }>;
}) {
  const session = await requireSession();
  const { t } = await getI18n();
  const [{ id: rawKey }, { tab: tabParam, start }] = await Promise.all([params, searchParams]);
  const tab = projectTab(tabParam);
  let key = rawKey;
  try {
    key = decodeURIComponent(rawKey);
  } catch {
    key = rawKey;
  }
  const supabase = await createClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
  const projectLookup = supabase
    .from("projects")
    .select(
      "id, code, name, ficha_url, kind, status, client_id, partner, contract_signed_on, proposal_url, drive_folder_url, planned_duration, kickoff_on, end_on, actual_end_on, payment_schedule, billing_point, comments, confirmed_at, file_retention_resolution, clients(name), workstreams(id, name, status, start_on, end_on, assignments(id, person_id, role_id, people(display_name), roles(name)))",
    );
  const { data: project } = isUuid
    ? await projectLookup.eq("id", key).maybeSingle()
    : await projectLookup.eq("code", key).maybeSingle();
  if (!project) notFound();
  if (key !== projectSlug(project)) redirect(projectPath(project));
  const id = project.id;

  const client = project.clients as { name: string } | { name: string }[] | null;
  const clientName = Array.isArray(client) ? client[0]?.name : client?.name;
  const workstreams = [...(project.workstreams ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name, "es"),
  );
  const workstreamIds = workstreams.map((ws) => ws.id);

  const fichaData =
    tab === "ficha"
      ? await Promise.all([
          supabase.from("clients").select("id, name").order("name"),
          supabase
            .from("project_contacts")
            .select("id, name, contact_type, job_title, email, phone, comment, sort_order")
            .eq("project_id", id)
            .order("sort_order")
            .order("name"),
          supabase.from("people").select("id, display_name").is("deleted_at", null).order("display_name"),
          supabase.from("roles").select("id, name").is("deleted_at", null).order("name"),
          supabase.from("project_aliases").select("id").eq("project_id", id).limit(1),
        ])
      : null;
  const hoursData =
    tab === "horas"
      ? await Promise.all([
          supabase
            .from("project_aliases")
            .select("id, alias, client_hint")
            .eq("project_id", id)
            .order("alias"),
          supabase
            .from("time_entries")
            .select("raw_client_label, raw_project_label")
            .is("project_id", null)
            .limit(2000),
        ])
      : null;
  const { data: deliverableRows } =
    tab === "entregables" && workstreamIds.length
      ? await supabase
          .from("deliverables")
          .select(
            "id, workstream_id, kind, description, triggers_invoice, invoice_percent, delivery_on, url, invoiced, sort_order",
          )
          .in("workstream_id", workstreamIds)
          .is("deleted_at", null)
          .order("delivery_on", { ascending: true, nullsFirst: false })
          .order("sort_order")
          .order("created_at")
      : { data: [] as (DeliverableItem & { workstream_id: string })[] };

  const clients = fichaData?.[0].data ?? [];
  const contacts = fichaData?.[1].data ?? [];
  const people = fichaData?.[2].data ?? [];
  const roles = fichaData?.[3].data ?? [];
  const linked = (fichaData?.[4].data ?? []).length > 0;
  const aliases = hoursData?.[0].data ?? [];
  const unmatchedRows = hoursData?.[1].data ?? [];
  const unmatchedTruncated = unmatchedRows.length >= 2000;

  const unmatchedMap = new Map<
    string,
    { rawClientLabel: string; rawProjectLabel: string; entryCount: number }
  >();
  for (const row of unmatchedRows ?? []) {
    const key = `${row.raw_client_label}\0${row.raw_project_label}`;
    const prev = unmatchedMap.get(key);
    if (prev) prev.entryCount += 1;
    else {
      unmatchedMap.set(key, {
        rawClientLabel: row.raw_client_label,
        rawProjectLabel: row.raw_project_label,
        entryCount: 1,
      });
    }
  }
  const unmatched = [...unmatchedMap.values()];

  const kickoffLabel = formatDay(project.kickoff_on);
  const endLabel = formatDay(project.end_on);
  const proposalUrl = project.proposal_url?.trim() || null;
  const folderUrl = project.drive_folder_url?.trim() || null;
  const headerLinks = [
    proposalUrl ? { href: proposalUrl, label: t.projectForm.proposal, icon: "document" as const } : null,
    folderUrl ? { href: folderUrl, label: t.projectForm.folder, icon: "folder" as const } : null,
  ].filter(Boolean) as { href: string; label: string; icon: "document" | "folder" }[];

  const retentionPending = isFileRetentionPending(
    project.actual_end_on,
    project.file_retention_resolution as "done" | "not_applicable" | null,
  );
  const canResolveRetention = session.canEditProjects;
  const deliverablesByWs = new Map<string, DeliverableItem[]>();
  for (const row of deliverableRows ?? []) {
    const list = deliverablesByWs.get(row.workstream_id) ?? [];
    list.push(row);
    deliverablesByWs.set(row.workstream_id, list);
  }
  const basePath = projectPath(project);

  const fichaFields = {
    name: project.name,
    code: project.code,
    kind: project.kind,
    clientName: clientName ?? null,
    partner: project.partner,
    contract_signed_on: project.contract_signed_on,
    proposal_url: project.proposal_url,
    drive_folder_url: project.drive_folder_url,
    planned_duration: project.planned_duration,
    kickoff_on: project.kickoff_on,
    end_on: project.end_on,
    payment_schedule: project.payment_schedule,
    billing_point: project.billing_point,
  };
  const incomplete = fichaIncomplete(fichaFields);

  return (
    <div className="space-y-10">
      <div className="mx-auto max-w-xl space-y-10">
      <PageHeader
        kicker={
          <nav aria-label={t.projects.crumbs} className="flex flex-wrap items-center gap-1.5 text-xs">
            <Link href="/projects" className="text-muted hover:text-cyan">
              {t.nav.projects}
            </Link>
            <span aria-hidden className="text-muted">
              /
            </span>
            <span className="text-muted">{project.name?.trim() || project.code}</span>
          </nav>
        }
        title={project.name?.trim() || project.code}
        titleClassName="font-bold"
        description={
          <div className="space-y-1">
            {clientName ? <p className="text-sm text-muted">{clientName}</p> : null}
            {kickoffLabel || endLabel ? (
              <p className="text-xs text-muted">
                {kickoffLabel ?? t.projects.noKickoff} → {endLabel ?? t.projects.noEnd}
              </p>
            ) : null}
            {headerLinks.length > 0 ? (
              <p className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                {headerLinks.map((link) => (
                  <HeaderLink key={link.label} href={link.href} label={link.label} icon={link.icon} />
                ))}
              </p>
            ) : null}
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            {incomplete ? <FichaIncomplete /> : null}
            <StatusSelect
              value={project.status}
              canWrite={session.canEditProjects}
              onChange={updateProjectStatus.bind(null, project.id)}
            />
          </div>
        }
      />

      {retentionPending && project.actual_end_on ? (
        <FileRetentionBanner
          project={{
            id: project.id,
            code: project.code,
            actual_end_on: project.actual_end_on,
            drive_folder_url: project.drive_folder_url,
            clientName: clientName ?? null,
          }}
          canResolve={canResolveRetention}
        />
      ) : null}

      <ProjectTabs
        basePath={basePath}
        current={tab}
        aria={t.projects.sections}
        labels={{ ficha: t.projects.overview, entregables: t.projects.deliverables, horas: t.projects.hoursTab }}
      />

      {tab === "ficha" ? (
        <>
          {session.canEditProjects ? (
            <ImportFichaButton projectId={project.id} fichaUrl={project.ficha_url} />
          ) : null}
          <ConfirmProjectSwitch
            projectId={project.id}
            confirmed={Boolean(project.confirmed_at)}
            linked={linked}
            canWrite={session.canEditProjects}
          />

          <ProjectEditor
            projectId={project.id}
            canWrite={session.canEditProjects}
            clients={clients}
            values={{
              kind: project.kind,
              client_id: project.client_id,
              client_name: clientName ?? null,
              name: project.name,
              code: project.code,
              ficha_url: project.ficha_url,
              status: project.status,
              partner: project.partner,
              contract_signed_on: project.contract_signed_on,
              proposal_url: project.proposal_url,
              drive_folder_url: project.drive_folder_url,
              planned_duration: project.planned_duration,
              kickoff_on: project.kickoff_on,
              end_on: project.end_on,
              actual_end_on: project.actual_end_on,
              payment_schedule: project.payment_schedule,
              billing_point: project.billing_point,
              comments: project.comments,
            }}
          />

          <ProjectContacts
            projectId={project.id}
            canWrite={session.canEditProjects}
            contacts={contacts}
          />

          <section className="space-y-4">
            <SectionHeading title={t.projects.team} hint={t.projects.teamHint} />
            {workstreams.length === 0 ? (
              <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">
                {t.projects.noWorkstreamsYet}
              </p>
            ) : (
              <ul className="space-y-6">
                {workstreams.map((ws) => {
                  const assignments = ((ws.assignments ?? []) as {
                    id: string;
                    person_id: string;
                    role_id: string;
                    people: { display_name: string } | { display_name: string }[] | null;
                    roles: { name: string } | { name: string }[] | null;
                  }[]).map(
                    (asg): TeamAssignment => ({
                      id: asg.id,
                      person_id: asg.person_id,
                      role_id: asg.role_id,
                      person_name: relName(asg.people, "display_name"),
                      role_name: relName(asg.roles, "name"),
                    }),
                  );
                  return (
                    <li key={ws.id} className="space-y-4">
                      <Card className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                        <Link
                          href={`/workstreams/${ws.id}`}
                          className="text-sm font-medium text-ink hover:text-cyan"
                        >
                          {ws.name}
                        </Link>
                        <StatusSelect
                          value={ws.status}
                          canWrite={session.canEditProjects}
                          onChange={updateWorkstreamStatus.bind(null, ws.id)}
                        />
                        <span className="text-xs text-muted">
                          {formatDay(ws.start_on) ?? "—"} → {formatDay(ws.end_on) ?? "—"}
                        </span>
                      </Card>
                      <WorkstreamTeam
                        workstreamId={ws.id}
                        canManage={session.canEditProjects}
                        assignments={assignments}
                        people={people.map((person) => ({ id: person.id, label: person.display_name }))}
                        roles={roles.map((role) => ({ id: role.id, label: role.name }))}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            {session.canEditProjects ? <AddWorkstreamSection projectId={project.id} /> : null}
          </section>
        </>
      ) : null}

      {tab === "entregables" ? (
        <section className="space-y-6">
          <SectionHeading title={t.projects.deliverables} count={deliverableRows?.length ?? 0} />
          {workstreams.length === 0 ? (
            <p className="text-sm text-muted">{t.projects.noWorkstreamsYet}</p>
          ) : (
            workstreams.map((ws) => (
              <div key={ws.id} className="space-y-3">
                <h3 className="text-sm font-medium text-ink">
                  <Link href={`/workstreams/${ws.id}`} className="hover:text-cyan">
                    {ws.name}
                  </Link>
                </h3>
                <WorkstreamDeliverables
                  workstreamId={ws.id}
                  canEdit={session.canEditProjects}
                  canManage={session.canEditProjects}
                  deliverables={deliverablesByWs.get(ws.id) ?? []}
                  showTitle={false}
                />
              </div>
            ))
          )}
        </section>
      ) : null}

      {tab === "horas" ? (
        <ProjectHoursAliases
          projectId={project.id}
          canWrite={session.canEditProjects}
          aliases={aliases.map((row) => ({
            id: row.id,
            alias: row.alias,
            clientHint: row.client_hint,
          }))}
          unmatched={unmatched}
          unmatchedTruncated={unmatchedTruncated}
        />
      ) : null}
      </div>

      {tab === "entregables" ? (
        <section className="space-y-3">
          <SectionHeading title={t.projects.timeline} />
          <ProjectTimeline projectId={project.id} canWrite={session.canEditProjects} start={start} />
        </section>
      ) : null}

      {tab === "horas" ? (
        <ProjectHoursTable projectId={project.id} canEdit={session.canEditPeople} />
      ) : null}
    </div>
  );
}
