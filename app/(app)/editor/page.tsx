import Link from "next/link";
import { redirect } from "next/navigation";
import { homePathForRole, requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FileRetentionSection } from "@/components/FileRetentionBanner";
import { fetchPendingFileRetentionProjects } from "@/lib/file-retention-query";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { projectPath } from "@/lib/project-path";
import { getI18n } from "@/lib/i18n/server";

type EditorProject = {
  id: string;
  code: string;
  name: string;
  clientName: string;
};

type UpcomingDeliverable = {
  id: string;
  description: string;
  delivery_on: string;
  kind: string;
  projectId: string;
  projectCode: string;
  projectName: string;
};

function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

function addDaysIso(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function formatDay(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

export default async function EditorHomePage() {
  const session = await requireSession();
  const { t } = await getI18n();
  if (session.appRole !== "pm") {
    redirect(homePathForRole(session.appRole));
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("person_id")
    .eq("id", session.id)
    .maybeSingle();

  const personId = profile?.person_id ?? null;
  let projects: EditorProject[] = [];
  let upcoming: UpcomingDeliverable[] = [];
  let retentionProjects: Awaited<ReturnType<typeof fetchPendingFileRetentionProjects>> = [];
  const canResolveRetention = true;

  if (personId) {
    const { data: pmRole } = await supabase
      .from("roles")
      .select("id")
      .eq("name", "PM")
      .is("deleted_at", null)
      .maybeSingle();

    if (pmRole?.id) {
      const { data: rows } = await supabase
        .from("assignments")
        .select("projects(id, code, name, status, clients(name))")
        .eq("person_id", personId)
        .eq("role_id", pmRole.id);

      const byProject = new Map<string, EditorProject>();
      const pmProjectIds: string[] = [];

      for (const row of rows ?? []) {
        const projectRel = row.projects as
          | {
              id: string;
              code: string;
              name: string | null;
              status: string;
              clients: { name: string } | { name: string }[] | null;
            }
          | {
              id: string;
              code: string;
              name: string | null;
              status: string;
              clients: { name: string } | { name: string }[] | null;
            }[]
          | null;
        const project = Array.isArray(projectRel) ? projectRel[0] : projectRel;
        if (!project) continue;
        pmProjectIds.push(project.id);
        if (project.status !== "en_curso" || byProject.has(project.id)) continue;
        const clientRel = project.clients;
        const clientName = Array.isArray(clientRel) ? clientRel[0]?.name : clientRel?.name;
        byProject.set(project.id, {
          id: project.id,
          code: project.code,
          name: project.name?.trim() || project.code,
          clientName: clientName ?? "",
        });
      }

      projects = [...byProject.values()].sort((a, b) => a.code.localeCompare(b.code, "es"));
      const currentIds = projects.map((project) => project.id);
      retentionProjects = await fetchPendingFileRetentionProjects(supabase, {
        projectIds: [...new Set(pmProjectIds)],
      });

      if (currentIds.length > 0) {
        const today = todayInBuenosAires();
        const until = addDaysIso(today, 14);
        const { data: deliverableRows } = await supabase
          .from("deliverables")
          .select("id, description, delivery_on, kind, project_id, projects(code, name)")
          .in("project_id", currentIds)
          .is("deleted_at", null)
          .not("delivery_on", "is", null)
          .gte("delivery_on", today)
          .lte("delivery_on", until)
          .order("delivery_on", { ascending: true });

        upcoming = (deliverableRows ?? []).map((row) => {
          const projectRel = row.projects as
            | { code: string; name: string | null }
            | { code: string; name: string | null }[]
            | null;
          const project = Array.isArray(projectRel) ? projectRel[0] : projectRel;
          return {
            id: row.id,
            description: row.description,
            delivery_on: row.delivery_on as string,
            kind: row.kind,
            projectId: row.project_id,
            projectCode: project?.code ?? "—",
            projectName: project?.name?.trim() || project?.code || "—",
          };
        });
      }
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <PageHeader title={t.editor.title} titleClassName="font-bold" />

      {!personId ? (
        <p className="text-sm text-muted">{t.editor.unlinked}</p>
      ) : (
        <>
          <FileRetentionSection projects={retentionProjects} canResolve={canResolveRetention} />

          <section className="space-y-4">
            <SectionHeading
              title={t.editor.upcoming}
              count={upcoming.length}
              hint={t.editor.upcomingHint}
            />
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted">{t.editor.upcomingEmpty}</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
                {upcoming.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={projectPath({ id: item.projectId, code: item.projectCode })}
                      className="flex flex-wrap items-baseline justify-between gap-3 px-4 py-3 transition-colors hover:bg-canvas/60"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-muted">{item.projectName}</p>
                        <p className="mt-0.5 text-sm font-medium text-ink">{item.description}</p>
                      </div>
                      <time
                        dateTime={item.delivery_on}
                        className="shrink-0 text-base font-medium tabular-nums text-navy"
                      >
                        {formatDay(item.delivery_on)}
                      </time>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-4">
            <SectionHeading
              title={t.editor.current}
              count={projects.length}
              hint={t.editor.currentHint}
            />
            {projects.length === 0 ? (
              <p className="text-sm text-muted">{t.editor.currentEmpty}</p>
            ) : (
              <ul className="space-y-2">
                {projects.map((project) => (
                  <li key={project.id}>
                    <Card className="px-4 py-3">
                      <div>
                        <Link
                          href={projectPath(project)}
                          className="text-base font-medium text-ink hover:text-cyan"
                        >
                          {project.name}
                        </Link>
                        {project.clientName ? (
                          <p className="mt-0.5 text-xs text-muted">{project.clientName}</p>
                        ) : null}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
