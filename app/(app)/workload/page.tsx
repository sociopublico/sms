import { Suspense } from "react";
import Link from "next/link";
import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addWeeks, mondayOf, toISODate, weekRange } from "@/lib/dates";
import { LoadHeatmap } from "@/components/LoadHeatmap";
import { UrlFilterBar } from "@/components/ui/FilterBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { getI18n } from "@/lib/i18n/server";
import { listParam } from "@/lib/filter-params";

export default async function CargaPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; role?: string; leads?: string }>;
}) {
  await requirePeopleEditor();
  const { t } = await getI18n();
  const { start, role, leads } = await searchParams;
  const roleIds = listParam(role);
  const showLeads = leads === "1";
  const leadsParams = new URLSearchParams();
  if (start) leadsParams.set("start", start);
  if (role) leadsParams.set("role", role);
  if (!showLeads) leadsParams.set("leads", "1");
  const leadsQuery = leadsParams.toString();
  const leadsHref = leadsQuery ? `/workload?${leadsQuery}` : "/workload";
  const startMonday = start ?? toISODate(addWeeks(mondayOf(new Date()), -2));
  const weeks = weekRange(startMonday, 12);
  const thisWeek = toISODate(mondayOf(new Date()));
  const nextWeek = toISODate(addWeeks(mondayOf(new Date()), 1));
  const weekQuery = [...new Set([...weeks, thisWeek, nextWeek])];

  const supabase = await createClient();
  const [{ data: people }, { data: cells }, { data: details }, { data: roles }, { data: projectRows }] =
    await Promise.all([
      supabase
        .from("people")
        .select("id, display_name, is_lead, person_roles(role_id)")
        .is("deleted_at", null)
        .eq("hidden", false)
        .order("display_name"),
      supabase.from("person_week_load").select("person_id, week_start, load_count").in("week_start", weekQuery),
      supabase
        .from("person_week_load_detail")
        .select(
          "person_id, week_start, project_id, project_code, client_name, workstream_id, workstream_name, task_name, role_name, always_on_duty",
        )
        .in("week_start", weeks),
      supabase.from("roles").select("id, name").is("deleted_at", null).order("name"),
      supabase.from("projects").select("id, name"),
    ]);

  const projectName = new Map((projectRows ?? []).map((row) => [row.id, row.name?.trim() || ""]));
  const loadDetails = (details ?? []).map((row) => ({
    ...row,
    project_name: projectName.get(row.project_id) || row.project_code,
  }));

  const filtered = (people ?? []).filter((p) => {
    if (p.is_lead && !showLeads) return false;
    if (!roleIds) return true;
    return (p.person_roles ?? []).some((pr) => roleIds.includes(pr.role_id));
  });

  const thisWeekLoad = new Set(
    (cells ?? []).filter((c) => c.week_start === thisWeek && c.load_count > 0).map((c) => c.person_id),
  );
  const nextWeekLoad = new Set(
    (cells ?? []).filter((c) => c.week_start === nextWeek && c.load_count > 0).map((c) => c.person_id),
  );
  const cyanDotIds = filtered.filter((p) => thisWeekLoad.has(p.id) && !nextWeekLoad.has(p.id)).map((p) => p.id);
  const orangeDotIds = filtered.filter((p) => !thisWeekLoad.has(p.id) && !nextWeekLoad.has(p.id)).map((p) => p.id);

  return (
    <div className="space-y-3">
      <PageHeader
        title={t.workload.title}
        description={t.workload.description}
      />
      <UrlFilterBar
        basePath="/workload"
        values={{ role: roleIds }}
        fields={[
          {
            key: "role",
            label: t.common.role,
            options: (roles ?? []).map((item) => ({ value: item.id, label: item.name })),
          },
        ]}
        aside={
          <Link
            href={leadsHref}
            scroll={false}
            aria-pressed={showLeads}
            className={`rounded-full border px-2.5 py-0.5 text-sm ${
              showLeads ? "border-cyan bg-paper text-navy" : "border-line bg-paper text-muted hover:text-navy"
            }`}
          >
            {t.workload.showLeads}
          </Link>
        }
      />
      <Suspense fallback={null}>
        <LoadHeatmap
          people={filtered}
          weeks={weeks}
          cells={cells ?? []}
          details={loadDetails}
          cyanDotIds={cyanDotIds}
          orangeDotIds={orangeDotIds}
          thisWeek={thisWeek}
        />
      </Suspense>
    </div>
  );
}
