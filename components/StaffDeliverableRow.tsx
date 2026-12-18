"use client";

import Link from "next/link";
import { useTransition } from "react";
import { setDeliverableInvoiced } from "@/app/(app)/deliverable-actions";
import { projectPath } from "@/lib/project-path";

export type StaffDeliverableItem = {
  id: string;
  description: string;
  invoice_percent: number | string;
  delivery_on: string | null;
  url: string | null;
  invoiced: boolean;
  projectId: string;
  projectName: string;
  projectCode: string;
};

function formatDay(iso: string | null | undefined) {
  if (!iso) return "Sin fecha";
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function formatPercent(value: number | string) {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `${num} %`;
}

const checkboxClass = "h-4 w-4 rounded border-line text-[var(--texto)] accent-[var(--casi-negro)]";

export function StaffDeliverableRow({
  item,
  canEdit,
  showInvoicedToggle = true,
}: {
  item: StaffDeliverableItem;
  canEdit: boolean;
  showInvoicedToggle?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <li className="border border-line bg-paper px-4 py-3 transition-colors hover:border-[var(--borde)] hover:bg-canvas">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link href={projectPath({ id: item.projectId, code: item.projectCode })} className="block">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-sm font-medium text-navy">{item.projectName}</span>
            </div>
            <p className="mt-1 text-sm text-ink">{item.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span>{formatDay(item.delivery_on)}</span>
              <span>{formatPercent(item.invoice_percent)}</span>
            </div>
          </Link>
          {item.url ? (
            <p className="mt-2 text-xs">
              <a href={item.url} target="_blank" rel="noreferrer" className="ui-text-link">
                Abrir entregable
              </a>
            </p>
          ) : (
            <p className="mt-2 text-xs text-muted">Sin link</p>
          )}
        </div>

        {showInvoicedToggle ? (
          <label className={`flex shrink-0 items-center gap-2 pt-0.5 text-sm text-navy ${canEdit ? "cursor-pointer" : ""}`}>
            <input
              type="checkbox"
              className={checkboxClass}
              checked={item.invoiced}
              disabled={pending || !canEdit}
              onChange={(event) => {
                if (!canEdit) return;
                const next = event.target.checked;
                startTransition(async () => {
                  await setDeliverableInvoiced(item.id, item.projectId, next);
                });
              }}
            />
            <span className="font-medium">Facturado</span>
          </label>
        ) : item.invoiced ? (
          <span className="shrink-0 pt-0.5 text-xs font-medium text-ink">Facturado</span>
        ) : null}
      </div>
    </li>
  );
}
