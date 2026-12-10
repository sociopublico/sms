import type { createClient } from "@/lib/supabase/server";
import { err } from "@/lib/i18n/server";
import type { ParsedFicha } from "@/lib/ficha-sheet";
import { syncFileRetentionTimelineMarker } from "@/lib/file-retention-sync";
import type { FileRetentionResolution } from "@/lib/file-retention";
import { syncConfirmedProjectHours } from "@/lib/project-hours-rows";

type Db = Awaited<ReturnType<typeof createClient>>;

function norm(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function filled(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

async function findOrCreateClient(supabase: Db, name: string) {
  const { data: existing } = await supabase.from("clients").select("id").eq("name", name).maybeSingle();
  if (existing) return existing.id;
  const { data, error } = await supabase.from("clients").insert({ name }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function applyFichaImport(supabase: Db, projectId: string, fichaUrl: string, ficha: ParsedFicha) {
  const { data: current, error: readError } = await supabase
    .from("projects")
    .select("id, name, kind, actual_end_on, file_retention_resolution")
    .eq("id", projectId)
    .maybeSingle();
  if (readError) throw new Error(readError.message);
  if (!current) throw new Error(await err("projectNotFound"));

  const warnings: string[] = [];
  const sheet = ficha.project;
  const patch: Record<string, string | null> = { ficha_url: fichaUrl.trim() };
  const filledFields: string[] = [];

  function setText(column: string, label: string, value: string) {
    const next = filled(value);
    if (!next) return;
    patch[column] = next;
    filledFields.push(label);
  }

  setText("name", "nombre", sheet.name);
  setText("code", "ID", sheet.code);
  setText("partner", "partner", sheet.partner);
  setText("contract_signed_on", "firma", sheet.contractSignedOn);
  setText("proposal_url", "propuesta", sheet.proposalUrl);
  setText("drive_folder_url", "carpeta", sheet.driveFolderUrl);
  setText("planned_duration", "duración", sheet.plannedDuration);
  setText("kickoff_on", "kickoff", sheet.kickoffOn);
  setText("end_on", "fin de contrato", sheet.endOn);
  setText("payment_schedule", "agenda de pagos", sheet.paymentSchedule);
  setText("comments", "comentarios", sheet.comments);
  if (sheet.billingPoint) {
    patch.billing_point = sheet.billingPoint;
    filledFields.push("punto de cobro");
  }
  if (sheet.endOn && !current.actual_end_on) patch.actual_end_on = sheet.endOn;

  const clientName = filled(sheet.client);
  if (clientName && current.kind === "client") {
    patch.client_id = await findOrCreateClient(supabase, clientName);
    filledFields.push("cliente");
  } else if (clientName && current.kind === "internal" && norm(clientName) !== "interno") {
    warnings.push(await err("internalClient"));
  }

  const { error: updateError } = await supabase.from("projects").update(patch).eq("id", projectId);
  if (updateError) {
    if (updateError.code === "23505") throw new Error(await err("codeTaken"));
    throw new Error(updateError.message);
  }

  await syncFileRetentionTimelineMarker(
    supabase,
    projectId,
    (patch.actual_end_on as string | null | undefined) ?? current.actual_end_on,
    (current.file_retention_resolution as FileRetentionResolution | null) ?? null,
  );

  const { data: existingContacts, error: contactsError } = await supabase
    .from("project_contacts")
    .select("name")
    .eq("project_id", projectId);
  if (contactsError) throw new Error(contactsError.message);
  const knownContacts = new Set((existingContacts ?? []).map((row) => norm(row.name)));
  let contactsAdded = 0;
  for (const contact of ficha.contacts) {
    if (knownContacts.has(norm(contact.name))) continue;
    const { error } = await supabase.from("project_contacts").insert({
      project_id: projectId,
      name: contact.name,
      contact_type: filled(contact.contactType),
      job_title: filled(contact.jobTitle),
      email: filled(contact.email),
      phone: filled(contact.phone),
      comment: filled(contact.comment),
      sort_order: contactsAdded,
    });
    if (error) throw new Error(error.message);
    knownContacts.add(norm(contact.name));
    contactsAdded += 1;
  }

  let workstreamName: string | null = null;
  let deliverablesAdded = 0;
  let peopleAdded = 0;
  if (ficha.deliverables.length || ficha.team.length) {
    const { data: workstreams, error: wsError } = await supabase
      .from("workstreams")
      .select("id, name")
      .eq("project_id", projectId)
      .order("name");
    if (wsError) throw new Error(wsError.message);
    let target = workstreams?.[0] ?? null;
    if (!target) {
      const name = (patch.name as string | null) || current.name?.trim() || "General";
      const { data: created, error: createError } = await supabase
        .from("workstreams")
        .insert({ project_id: projectId, name, status: "en_curso" })
        .select("id, name")
        .single();
      if (createError) throw new Error(createError.message);
      target = created;
    }
    workstreamName = target.name;
    if ((workstreams?.length ?? 0) > 1) {
      warnings.push(`Equipo y entregables fueron a “${target.name}”.`);
    }

    if (ficha.deliverables.length) {
      const { data: existing, error: delError } = await supabase
        .from("deliverables")
        .select("description")
        .eq("workstream_id", target.id)
        .is("deleted_at", null);
      if (delError) throw new Error(delError.message);
      const known = new Set((existing ?? []).map((row) => norm(row.description)));
      for (const item of ficha.deliverables) {
        if (known.has(norm(item.description))) continue;
        const { error } = await supabase.from("deliverables").insert({
          workstream_id: target.id,
          kind: item.kind,
          description: item.description,
          triggers_invoice: item.triggersInvoice,
          invoice_percent: item.invoicePercent,
          delivery_on: item.deliveryOn,
          url: item.url,
          invoiced: item.invoiced,
          sort_order: item.sortOrder,
        });
        if (error) throw new Error(error.message);
        known.add(norm(item.description));
        deliverablesAdded += 1;
      }
    }

    if (ficha.team.length) {
      const [{ data: people, error: peopleError }, { data: roles, error: rolesError }, { data: assignments, error: asgError }] =
        await Promise.all([
          supabase.from("people").select("id, display_name").is("deleted_at", null).eq("hidden", false),
          supabase.from("roles").select("id, name").is("deleted_at", null),
          supabase.from("assignments").select("person_id, role_id").eq("workstream_id", target.id),
        ]);
      if (peopleError) throw new Error(peopleError.message);
      if (rolesError) throw new Error(rolesError.message);
      if (asgError) throw new Error(asgError.message);
      const personByName = new Map((people ?? []).map((person) => [norm(person.display_name), person.id]));
      const roleByName = new Map((roles ?? []).map((role) => [norm(role.name), role.id]));
      const existingKeys = new Set((assignments ?? []).map((row) => `${row.person_id}:${row.role_id}`));
      for (const member of ficha.team) {
        const personId = personByName.get(norm(member.personName));
        const roleId = roleByName.get(norm(member.roleName));
        if (!personId) {
          warnings.push(await err("notInPeople", { name: member.personName }));
          continue;
        }
        if (!roleId) {
          warnings.push(
            await err("notInRoles", {
              role: member.roleName || (await err("noRole")),
              name: member.personName,
            }),
          );
          continue;
        }
        const key = `${personId}:${roleId}`;
        if (existingKeys.has(key)) continue;
        const { error } = await supabase.from("assignments").insert({
          workstream_id: target.id,
          person_id: personId,
          role_id: roleId,
        });
        if (error) throw new Error(error.message);
        existingKeys.add(key);
        peopleAdded += 1;
      }
    }
  }

  await syncConfirmedProjectHours(supabase, projectId);

  const bits = [await err("importFields", { count: filledFields.length })];
  if (contactsAdded) {
    bits.push(await err(contactsAdded === 1 ? "importContactOne" : "importContactMany", { count: contactsAdded }));
  }
  if (deliverablesAdded) {
    bits.push(
      await err(deliverablesAdded === 1 ? "importDeliverableOne" : "importDeliverableMany", { count: deliverablesAdded }),
    );
  }
  if (peopleAdded) {
    bits.push(await err(peopleAdded === 1 ? "importPersonOne" : "importPersonMany", { count: peopleAdded }));
  }
  const where =
    workstreamName && (deliverablesAdded || peopleAdded) ? await err("importWhere", { name: workstreamName }) : "";
  const warn = warnings.length ? ` ${warnings.join(" ")}` : "";
  return err("importSummary", { bits: bits.join(", "), where, warn });
}
