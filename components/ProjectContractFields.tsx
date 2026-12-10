"use client";

import { useState, type ReactNode } from "react";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { useI18n } from "@/lib/i18n/provider";

export type ProjectContractValues = {
  partner: string | null;
  contract_signed_on: string | null;
  proposal_url: string | null;
  drive_folder_url: string | null;
  planned_duration: string | null;
  kickoff_on: string | null;
  end_on: string | null;
  actual_end_on: string | null;
  payment_schedule: string | null;
  billing_point: string | null;
  comments: string | null;
};

export function ProjectContractFields({ defaults }: { defaults?: Partial<ProjectContractValues> }) {
  const initialEnd = defaults?.end_on ?? "";
  const initialActual = defaults?.actual_end_on ?? initialEnd;
  const [endOn, setEndOn] = useState(initialEnd);
  const [actualEndOn, setActualEndOn] = useState(initialActual);
  const { t } = useI18n();
  const [actualTouched, setActualTouched] = useState(
    Boolean(defaults?.actual_end_on && defaults.actual_end_on !== (defaults.end_on ?? null)),
  );

  return (
    <>
      <Field label={t.projectForm.partner}>
        <input name="partner" defaultValue={defaults?.partner ?? ""} className={fieldControlClass} />
      </Field>
      <Field label={t.projectForm.proposalLink} required>
        <input
          name="proposal_url"
          type="url"
          inputMode="url"
          defaultValue={defaults?.proposal_url ?? ""}
          placeholder="https://"
          title={t.projectForm.urlHint}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.folder} required>
        <input
          name="drive_folder_url"
          type="url"
          inputMode="url"
          defaultValue={defaults?.drive_folder_url ?? ""}
          placeholder="https://"
          title={t.projectForm.urlHint}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.duration} required>
        <input
          name="planned_duration"
          defaultValue={defaults?.planned_duration ?? ""}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.kickoffLong}>
        <input
          name="kickoff_on"
          type="date"
          defaultValue={defaults?.kickoff_on ?? ""}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.contractEndLong} required>
        <input
          name="end_on"
          type="date"
          value={endOn}
          onChange={(e) => {
            const value = e.target.value;
            setEndOn(value);
            if (!actualTouched) setActualEndOn(value);
          }}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.actualEndLong}>
        <input
          name="actual_end_on"
          type="date"
          value={actualEndOn}
          onChange={(e) => {
            setActualTouched(true);
            setActualEndOn(e.target.value);
          }}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.payments} required>
        <textarea
          name="payment_schedule"
          rows={4}
          defaultValue={defaults?.payment_schedule ?? ""}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.billing} required>
        <select name="billing_point" defaultValue={defaults?.billing_point ?? ""} className={fieldControlClass}>
          <option value="">{t.projectForm.unset}</option>
          <option value="spuy">{t.billing.spuy}</option>
          <option value="spar">{t.billing.spar}</option>
        </select>
      </Field>
      <Field label={t.projectForm.comments}>
        <textarea
          name="comments"
          rows={3}
          defaultValue={defaults?.comments ?? ""}
          className={fieldControlClass}
        />
      </Field>
    </>
  );
}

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

function billingLabel(
  value: string | null | undefined,
  billing: { spuy: string; spar: string },
) {
  if (value === "spuy") return billing.spuy;
  if (value === "spar") return billing.spar;
  return "—";
}

function UrlOrDash({ href }: { href: string | null | undefined }) {
  const value = href?.trim();
  if (!value) return "—";
  return (
    <a href={value} className="break-all text-cyan hover:underline" target="_blank" rel="noreferrer">
      {value}
    </a>
  );
}

export function ProjectContractReadout({ values }: { values: ProjectContractValues }) {
  const { t } = useI18n();
  const rows: { label: string; value: ReactNode }[] = [
    { label: t.projectForm.partner, value: dash(values.partner) },
    { label: t.projectForm.proposal, value: <UrlOrDash href={values.proposal_url} /> },
    { label: t.projectForm.folder, value: <UrlOrDash href={values.drive_folder_url} /> },
    { label: t.projectForm.duration, value: dash(values.planned_duration) },
    { label: t.projectForm.kickoff, value: formatDay(values.kickoff_on) },
    { label: t.projectForm.contractEnd, value: formatDay(values.end_on) },
    { label: t.projectForm.actualEnd, value: formatDay(values.actual_end_on) },
    { label: t.projectForm.payments, value: dash(values.payment_schedule) },
    { label: t.projectForm.billing, value: billingLabel(values.billing_point, t.billing) },
    { label: t.projectForm.comments, value: dash(values.comments) },
  ];

  return (
    <dl className="space-y-3 text-sm">
      {rows.map((row) => (
        <div key={row.label}>
          <dt className="font-medium text-navy">{row.label}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
