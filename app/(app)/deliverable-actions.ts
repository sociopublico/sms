"use server";

import { revalidatePath } from "next/cache";
import { err } from "@/lib/i18n/server";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formPayload, withAudit } from "@/lib/audit";
import { parseOptionalHttpUrl } from "@/lib/urls";

async function assertProjectEditor() {
  const session = await requireSession();
  if (!session.canEditProjects) throw new Error(await err("noEdit"));
  return { supabase: await createClient(), session };
}

async function parseDeliverableKind(formData: FormData) {
  const kind = String(formData.get("kind") ?? "");
  if (kind !== "product" && kind !== "hours") throw new Error(await err("deliverableKind"));
  return kind;
}

function parseOptionalDate(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();
  return value || null;
}

function parseCheckbox(formData: FormData, name: string) {
  return formData.get(name) === "true";
}

async function parseInvoicePercent(formData: FormData) {
  const raw = String(formData.get("invoice_percent") ?? "").trim();
  if (!raw) return 0;
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0) throw new Error(await err("percentInvalid"));
  return value;
}

async function parseSortOrder(formData: FormData) {
  const raw = String(formData.get("sort_order") ?? "").trim();
  if (!raw) return 0;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) throw new Error(await err("orderInvalid"));
  return value;
}

function revalidateDeliverablePaths(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
  revalidatePath("/timeline");
  revalidatePath("/deliverables");
}

export async function createDeliverable(formData: FormData) {
  return withAudit(
    "deliverables.create",
    async () => {
      const { supabase } = await assertProjectEditor();
      const projectId = String(formData.get("project_id") ?? "").trim();
      const description = String(formData.get("description") ?? "").trim();
      if (!projectId) throw new Error(await err("projectRequired"));
      if (!description) throw new Error(await err("descriptionRequired"));

      const { data: last } = await supabase
        .from("deliverables")
        .select("sort_order")
        .eq("project_id", projectId)
        .is("deleted_at", null)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { error } = await supabase.from("deliverables").insert({
        project_id: projectId,
        kind: await parseDeliverableKind(formData),
        description,
        triggers_invoice: parseCheckbox(formData, "triggers_invoice"),
        invoice_percent: await parseInvoicePercent(formData),
        delivery_on: parseOptionalDate(formData, "delivery_on"),
        url: await parseOptionalHttpUrl(String(formData.get("url") ?? ""), "deliverableLink"),
        invoiced: parseCheckbox(formData, "invoiced"),
        sort_order: (last?.sort_order ?? -1) + 1,
      });
      if (error) throw new Error(error.message);
      revalidateDeliverablePaths(projectId);
    },
    formPayload(formData),
    { type: "project", id: String(formData.get("project_id") ?? "") || undefined },
  );
}

export async function updateDeliverable(formData: FormData) {
  return withAudit(
    "deliverables.update",
    async () => {
      const { supabase } = await assertProjectEditor();
      const id = String(formData.get("id") ?? "").trim();
      const projectId = String(formData.get("project_id") ?? "").trim();
      const description = String(formData.get("description") ?? "").trim();
      if (!id || !projectId) throw new Error(await err("deliverableRequired"));
      if (!description) throw new Error(await err("descriptionRequired"));

      const patch: Record<string, unknown> = {
        kind: await parseDeliverableKind(formData),
        description,
        triggers_invoice: parseCheckbox(formData, "triggers_invoice"),
        invoice_percent: await parseInvoicePercent(formData),
        delivery_on: parseOptionalDate(formData, "delivery_on"),
        url: await parseOptionalHttpUrl(String(formData.get("url") ?? ""), "deliverableLink"),
        invoiced: parseCheckbox(formData, "invoiced"),
      };
      if (formData.has("sort_order")) {
        patch.sort_order = await parseSortOrder(formData);
      }

      const { error } = await supabase
        .from("deliverables")
        .update(patch)
        .eq("id", id)
        .is("deleted_at", null);
      if (error) throw new Error(error.message);
      revalidateDeliverablePaths(projectId);
    },
    formPayload(formData),
    { type: "deliverable", id: String(formData.get("id") ?? "") },
  );
}

export async function archiveDeliverable(deliverableId: string, projectId: string) {
  return withAudit(
    "deliverables.archive",
    async () => {
      const { supabase } = await assertProjectEditor();
      const { error } = await supabase
        .from("deliverables")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", deliverableId)
        .is("deleted_at", null);
      if (error) throw new Error(error.message);
      revalidateDeliverablePaths(projectId);
    },
    { deliverableId, projectId },
    { type: "deliverable", id: deliverableId },
  );
}

export async function setDeliverableInvoiced(
  deliverableId: string,
  projectId: string,
  invoiced: boolean,
) {
  return withAudit(
    "deliverables.set_invoiced",
    async () => {
      const { supabase } = await assertProjectEditor();
      if (!deliverableId || !projectId) throw new Error(await err("deliverableRequired"));
      const { error } = await supabase
        .from("deliverables")
        .update({ invoiced })
        .eq("id", deliverableId)
        .is("deleted_at", null);
      if (error) throw new Error(error.message);
      revalidateDeliverablePaths(projectId);
    },
    { deliverableId, projectId, invoiced },
    { type: "deliverable", id: deliverableId },
  );
}
