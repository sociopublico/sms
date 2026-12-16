import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { upsertPerson } from "../catalog-actions";
import { PeopleList, type PeopleListPerson } from "./PeopleList";
import { Card } from "@/components/ui/Card";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { getI18n } from "@/lib/i18n/server";

export default async function PeoplePage() {
  await requirePeopleEditor();
  const { t } = await getI18n();
  const supabase = await createClient();
  const [{ data: people }, { data: roles }, { data: profiles }, { data: invited }] = await Promise.all([
    supabase
      .from("people")
      .select("id, display_name, hidden, is_lead, person_roles(role_id, roles(name))")
      .is("deleted_at", null)
      .order("display_name"),
    supabase.from("roles").select("id, name").is("deleted_at", null).order("name"),
    supabase.from("profiles").select("email, person_id").not("email", "is", null),
    supabase.from("app_emails").select("email, person_id"),
  ]);

  const accounts = new Map<string, string | null>();
  for (const row of invited ?? []) {
    if (row.email) accounts.set(row.email.toLowerCase(), row.person_id);
  }
  for (const row of profiles ?? []) {
    if (row.email) accounts.set(row.email.toLowerCase(), row.person_id);
  }
  const emailByPerson = new Map<string, string>();
  for (const [email, personId] of accounts) {
    if (personId) emailByPerson.set(personId, email);
  }

  const rows: PeopleListPerson[] = (people ?? []).map((person) => {
    const links = person.person_roles ?? [];
    const roleIds: string[] = [];
    const roleNames = links
      .map((link) => {
        roleIds.push(link.role_id);
        const rel = link.roles as { name: string } | { name: string }[] | null;
        if (Array.isArray(rel)) return rel[0]?.name;
        return rel?.name;
      })
      .filter(Boolean)
      .join(", ");
    return {
      id: person.id,
      display_name: person.display_name,
      hidden: person.hidden,
      is_lead: person.is_lead,
      email: emailByPerson.get(person.id) ?? null,
      roleIds,
      roleNames,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t.people.title} description={t.people.description} />

      <Card className="p-5">
        <form action={upsertPerson}>
          <h2 className="text-sm font-medium text-ink">{t.people.new}</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <Field label={t.people.name}>
              <input name="display_name" required placeholder={t.people.name} className={fieldControlClass} />
            </Field>
            <div>
              <p className="mb-1 text-sm font-medium text-navy">{t.people.roles}</p>
              <div className="flex flex-wrap gap-2">
                {(roles ?? []).map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-sm"
                  >
                    <input type="checkbox" name="role_ids" value={role.id} />
                    {role.name}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <SubmitButton className="mt-4">{t.common.save}</SubmitButton>
        </form>
      </Card>

      <PeopleList
        people={rows}
        roles={(roles ?? []).map((role) => ({ id: role.id, name: role.name }))}
        accounts={[...accounts.entries()].map(([email, personId]) => ({ email, personId }))}
      />
    </div>
  );
}
