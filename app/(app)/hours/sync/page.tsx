import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { HoursSyncPanel } from "@/components/HoursSyncPanel";
import { PageNotice } from "@/components/ui/PageNotice";
import { PageHeader } from "@/components/ui/PageHeader";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";
import { monthLabelEs } from "@/lib/toggl-import";

function noticeFromSearchParams(params: {
  notice?: string;
  noticeKind?: string;
}): { kind: "ok" | "error"; text: string } | null {
  const text = params.notice?.trim();
  if (!text) return null;
  return {
    kind: params.noticeKind === "error" ? "error" : "ok",
    text,
  };
}

async function fetchPersonMonths(supabase: Awaited<ReturnType<typeof createClient>>) {
  const covered = new Set<string>();
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from("time_entries")
      .select("person_id, month_start")
      .range(from, from + size - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    for (const row of batch) {
      covered.add(`${row.person_id}|${String(row.month_start).slice(0, 10)}`);
    }
    if (batch.length < size) return covered;
  }
}

export default async function HorasSyncPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string; notice?: string; noticeKind?: string }>;
}) {
  const session = await requirePeopleEditor();
  const { t } = await getI18n();
  const { connected, error, notice, noticeKind } = await searchParams;
  const actionNotice = noticeFromSearchParams({ notice, noticeKind });
  const supabase = await createClient();
  const [{ data: files }, { data: connection }, monthsWithHours] = await Promise.all([
    supabase
      .from("drive_hours_files")
      .select(
        "id, file_name, folder_name, person_id, inferred_month, status, synced_at, error_message, people(display_name)",
      )
      .order("folder_name")
      .order("inferred_month", { ascending: true, nullsFirst: false })
      .order("file_name"),
    supabase
      .from("drive_connections")
      .select("connected_by, connected_at, root_folder_id")
      .eq("provider", "google")
      .eq("connected_by", session.id)
      .maybeSingle(),
    fetchPersonMonths(supabase),
  ]);

  type FileRow = {
    id: string;
    fileName: string;
    folderName: string;
    personId: string | null;
    personName: string | null;
    inferredMonth: string | null;
    monthLabel: string | null;
    status: string;
    syncedAt: string | null;
    errorMessage: string | null;
  };

  const mapped: FileRow[] = (files ?? []).map((file) => {
    const person = file.people as { display_name: string } | { display_name: string }[] | null;
    const personName = Array.isArray(person) ? person[0]?.display_name : person?.display_name;
    return {
      id: file.id,
      fileName: file.file_name,
      folderName: file.folder_name ?? "—",
      personId: file.person_id,
      personName: personName ?? null,
      inferredMonth: file.inferred_month,
      monthLabel: file.inferred_month ? monthLabelEs(file.inferred_month, t.monthsSync) : null,
      status:
        file.status !== "synced" &&
        file.person_id &&
        file.inferred_month &&
        monthsWithHours.has(`${file.person_id}|${String(file.inferred_month).slice(0, 10)}`)
          ? "manual"
          : file.status,
      syncedAt: file.synced_at,
      errorMessage: file.error_message,
    };
  });

  const byPerson = new Map<
    string,
    {
      personName: string;
      files: FileRow[];
      loaded: number;
      pending: number;
      incompatible: number;
    }
  >();

  for (const file of mapped) {
    const key = file.personId ?? `folder:${file.folderName}`;
    const label = file.personName ?? fill(t.sync.noPerson, { name: file.folderName });
    let group = byPerson.get(key);
    if (!group) {
      group = { personName: label, files: [], loaded: 0, pending: 0, incompatible: 0 };
      byPerson.set(key, group);
    }
    group.files.push(file);
    if (file.status === "pending") group.pending += 1;
    else if (file.status === "error") group.incompatible += 1;
    else group.loaded += 1; // synced | skipped
  }

  const groups = [...byPerson.values()].sort((a, b) =>
    a.personName.localeCompare(b.personName, "es"),
  );

  let banner: { kind: "ok" | "error"; text: string } | null = null;
  if (error) banner = { kind: "error", text: error };
  else if (connected === "1" && connection) {
    banner = { kind: "ok", text: t.sync.driveConnected };
  } else if (connected === "1" && !connection) {
    banner = {
      kind: "error",
      text: t.sync.googleReturn,
    };
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={t.sync.title}
        description={t.sync.description}
        actions={
          <a href="/hours" className="text-sm font-medium text-[var(--texto)] hover:underline">
            {t.sync.matrixBack}
          </a>
        }
      />
      {actionNotice ? (
        <PageNotice kind={actionNotice.kind} text={actionNotice.text} clearHref="/hours/sync" />
      ) : null}
      <HoursSyncPanel
        driveConnected={Boolean(connection)}
        isAdmin={session.isAdmin}
        banner={banner}
        groups={groups.map((group) => ({
          personName: group.personName,
          loaded: group.loaded,
          pending: group.pending,
          incompatible: group.incompatible,
          files: group.files,
        }))}
      />
    </div>
  );
}
