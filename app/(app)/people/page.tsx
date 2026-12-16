import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { renamePerson, setPersonHidden, setPersonLead, upsertPerson } from "../catalog-actions";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fill } from "@/lib/i18n/fill";
import { getI18n } from "@/lib/i18n/server";

export default async function PeoplePage() {
  const session = await requirePeopleEditor();
  const { t } = await getI18n();
  const supabase = await createClient();
  const [{ data: people }, { data: roles }] = await Promise.all([
    supabase
      .from("people")
      .select("id, display_name, hidden, is_lead, person_roles(role_id, roles(name))")
      .is("deleted_at", null)
      .order("display_name"),
    supabase.from("roles").select("id, name").is("deleted_at", null).order("name"),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.people.title}
        description={t.people.description}
      />

      {session.canEditPeople ? (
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
      ) : null}

      <Card className="overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">{t.people.person}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">{t.people.roles}</th>
              <th
                className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium"
                title={t.people.leadHint}
              >
                {t.people.lead}
              </th>
              {session.canEditPeople ? (
                <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3" />
              ) : null}
            </tr>
          </thead>
          <tbody>
            {(people ?? []).map((person) => {
              const roleNames = (person.person_roles ?? [])
                .map((pr) => {
                  const rel = pr.roles as { name: string } | { name: string }[] | null;
                  if (Array.isArray(rel)) return rel[0]?.name;
                  return rel?.name;
                })
                .filter(Boolean)
                .join(", ");
              return (
                <tr
                  key={person.id}
                  className={`border-b border-line last:border-0 ${person.hidden ? "bg-canvas/60" : ""}`}
                >
                  <td className="px-4 py-3 font-medium text-ink">
                    {session.canEditPeople ? (
                      <form action={renamePerson.bind(null, person.id)} className="flex flex-wrap items-center gap-2">
                        <input
                          name="display_name"
                          required
                          defaultValue={person.display_name}
                          aria-label={fill(t.common.nameOf, { name: person.display_name })}
                          className={`${fieldControlClass} max-w-56`}
                        />
                        <button type="submit" className="text-sm text-navy hover:text-cyan">
                          {t.common.save}
                        </button>
                        {person.hidden ? <Badge status="pausado">{t.people.hiddenBadge}</Badge> : null}
                      </form>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        {person.display_name}
                        {person.hidden ? <Badge status="pausado">{t.people.hiddenBadge}</Badge> : null}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{roleNames || "—"}</td>
                  <td className="px-4 py-3">
                    {session.canEditPeople ? (
                      <form action={setPersonLead.bind(null, person.id, !person.is_lead)}>
                        <button
                          type="submit"
                          aria-pressed={person.is_lead}
                          aria-label={fill(t.people.leadOf, { name: person.display_name })}
                          className={`rounded-full border px-2.5 py-0.5 text-sm ${
                            person.is_lead ? "border-cyan bg-paper text-navy" : "border-line bg-paper text-muted hover:text-navy"
                          }`}
                        >
                          {person.is_lead ? t.common.yes : t.common.no}
                        </button>
                      </form>
                    ) : (
                      <span className="text-muted">{person.is_lead ? t.common.yes : "—"}</span>
                    )}
                  </td>
                  {session.canEditPeople ? (
                    <td className="px-4 py-3 text-right">
                      {person.hidden ? (
                        <form action={setPersonHidden.bind(null, person.id, false)}>
                          <button type="submit" className="text-sm text-navy hover:text-cyan">
                            {t.people.show}
                          </button>
                        </form>
                      ) : (
                        <ConfirmDelete
                          label={person.display_name}
                          title={fill(t.people.hideTitle, { name: person.display_name })}
                          description={t.people.hideBody}
                          confirmLabel={t.people.hide}
                          triggerLabel={t.people.hide}
                          triggerClassName="text-sm text-navy hover:text-cyan"
                          action={setPersonHidden.bind(null, person.id, true)}
                        />
                      )}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
