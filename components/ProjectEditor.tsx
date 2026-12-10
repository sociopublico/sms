"use client";

import { useState, type ReactNode } from "react";
import { updateProject } from "@/app/(app)/project-actions";
import {
  ProjectContractFields,
  type ProjectContractValues,
} from "@/components/ProjectContractFields";
import { ProjectFields } from "@/components/ProjectFields";
import { Button } from "@/components/ui/Button";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Card } from "@/components/ui/Card";
import { RequiredMark } from "@/components/ui/Field";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useI18n } from "@/lib/i18n/provider";

function dash(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
}

function formatDay(iso: string | null | undefined) {
  if (!iso) return "—";
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function UrlOrDash({ href }: { href: string | null | undefined }) {
  const value = href?.trim();
  if (!value) return "—";
  return (
    <a
      href={value}
      className="break-all text-muted underline-offset-2 hover:text-cyan hover:underline"
      target="_blank"
      rel="noreferrer"
    >
      {value}
    </a>
  );
}

function DetailRow({
  label,
  value,
  required = false,
}: {
  label: string;
  value: ReactNode;
  required?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-muted">
        {label}
        {required ? <RequiredMark /> : null}
      </dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-sm text-ink">{value}</dd>
    </div>
  );
}

export type ProjectEditorValues = ProjectContractValues & {
  kind: string;
  client_id: string | null;
  client_name: string | null;
  name: string | null;
  code: string;
  ficha_url: string | null;
  status: string;
};

export function ProjectEditor({
  projectId,
  canWrite,
  clients,
  values,
}: {
  projectId: string;
  canWrite: boolean;
  clients: { id: string; name: string }[];
  values: ProjectEditorValues;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);

  function kindLabel(kind: string) {
    if (kind === "client") return t.kind.client;
    if (kind === "internal") return t.kind.internal;
    return kind;
  }

  function billingLabel(value: string | null | undefined) {
    if (value === "spuy") return t.billing.spuy;
    if (value === "spar") return t.billing.spar;
    return "—";
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading
          title={t.projectForm.title}
          hint={t.projectForm.hint}
        />
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {canWrite && !editing ? (
            <Button type="button" variant="ghost" onClick={() => setEditing(true)}>
              {t.common.edit}
            </Button>
          ) : null}
        </div>
      </div>

      {editing && canWrite ? (
          <Card className="p-6">
            <form
              action={async (formData) => {
                await updateProject(formData);
                setEditing(false);
              }}
              className="space-y-4"
            >
              <input type="hidden" name="id" value={projectId} />
              <input type="hidden" name="status" value={values.status} />
              <ProjectFields
                clients={clients}
                defaultKind={values.kind}
                defaultClientId={values.client_id ?? ""}
                defaultName={values.name ?? ""}
                defaultCode={values.code}
                defaultContractSignedOn={values.contract_signed_on ?? ""}
                defaultFichaUrl={values.ficha_url ?? ""}
              />
              <ProjectContractFields defaults={values} />
              <div className="flex flex-wrap items-center gap-3">
                <SubmitButton variant="primary" pendingLabel={t.common.saving}>
                  {t.common.save}
                </SubmitButton>
                <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                  {t.common.cancel}
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <Card className="p-6">
            <dl className="space-y-3">
              <DetailRow label={t.projectForm.projectName} value={dash(values.name)} required />
              <DetailRow label={t.projectForm.type} value={kindLabel(values.kind)} />
              <DetailRow
                label={t.projectForm.client}
                value={values.kind === "internal" ? t.kind.internal : dash(values.client_name)}
                required={values.kind !== "internal"}
              />
              <DetailRow label={t.projectForm.signedOn} value={formatDay(values.contract_signed_on)} required />
              <DetailRow label={t.projectForm.contractId} value={dash(values.code)} required />
              <DetailRow label={t.projectForm.spreadsheet} value={<UrlOrDash href={values.ficha_url} />} />
              <DetailRow label={t.projectForm.partner} value={dash(values.partner)} />
              <DetailRow label={t.projectForm.proposal} value={<UrlOrDash href={values.proposal_url} />} required />
              <DetailRow label={t.projectForm.folder} value={<UrlOrDash href={values.drive_folder_url} />} required />
              <DetailRow label={t.projectForm.duration} value={dash(values.planned_duration)} required />
              <DetailRow label={t.projectForm.kickoff} value={formatDay(values.kickoff_on)} />
              <DetailRow label={t.projectForm.contractEnd} value={formatDay(values.end_on)} required />
              <DetailRow label={t.projectForm.actualEnd} value={formatDay(values.actual_end_on)} />
              <DetailRow label={t.projectForm.payments} value={dash(values.payment_schedule)} required />
              <DetailRow label={t.projectForm.billing} value={billingLabel(values.billing_point)} required />
              <DetailRow label={t.projectForm.comments} value={dash(values.comments)} />
            </dl>
          </Card>
      )}
    </section>
  );
}
