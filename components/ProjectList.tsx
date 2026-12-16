"use client";

import Link from "next/link";
import { updateProjectStatus } from "@/app/(app)/project-actions";
import { Card } from "@/components/ui/Card";
import { fichaIncomplete, type FichaCompletenessInput } from "@/lib/ficha-completeness";
import { projectPath } from "@/lib/project-path";
import { StatusSelect } from "@/components/ui/StatusSelect";
import { useI18n } from "@/lib/i18n/provider";

export type ProjectListItem = FichaCompletenessInput & {
  id: string;
  status: string;
  hasHoursAlias: boolean;
};

function MetaPill({
  ok,
  okLabel,
  missingLabel,
}: {
  ok: boolean;
  okLabel: string;
  missingLabel: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        ok ? "bg-green/15 text-ink" : "bg-danger/15 text-ink"
      }`}
    >
      {ok ? okLabel : missingLabel}
    </span>
  );
}

export function ProjectList({
  projects,
  canWrite,
}: {
  projects: ProjectListItem[];
  canWrite: boolean;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-3">
      {projects.map((project) => {
        const hasFicha = !fichaIncomplete(project);
        return (
          <Card key={project.id} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={projectPath(project)} className="font-medium text-ink hover:text-cyan">
                    {project.name || project.code}
                  </Link>
                  <MetaPill ok={hasFicha} okLabel={t.projects.recordCompletePill} missingLabel={t.projects.recordIncompletePill} />
                  <MetaPill
                    ok={project.hasHoursAlias}
                    okLabel={t.projects.withLink}
                    missingLabel={t.projects.withoutLink}
                  />
                </div>
                <p className="mt-1 text-sm text-muted">{project.clientName}</p>
              </div>
              <StatusSelect
                value={project.status}
                canWrite={canWrite}
                onChange={updateProjectStatus.bind(null, project.id)}
              />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
