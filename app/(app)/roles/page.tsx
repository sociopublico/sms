import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { upsertRole } from "../catalog-actions";
import { RoleRow } from "./RoleRow";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { getI18n } from "@/lib/i18n/server";

export default async function RolesPage() {
  const session = await requirePeopleEditor();
  const { t } = await getI18n();
  const supabase = await createClient();
  const { data: roles } = await supabase.from("roles").select("*").is("deleted_at", null).order("name");

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.rolesPage.title}
        description={t.rolesPage.description}
      />
      {session.canEditPeople ? (
        <Card className="p-5">
          <form action={upsertRole} className="flex flex-wrap items-end gap-4">
            <Field label={t.rolesPage.name} className="min-w-56">
              <input name="name" required className={fieldControlClass} />
            </Field>
            <label className="mb-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="always_on_duty" />
              {t.rolesPage.alwaysOnCheck}
            </label>
            <Button type="submit" className="mb-0.5">
              {t.common.add}
            </Button>
          </form>
        </Card>
      ) : null}
      <Card className="overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[28rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">{t.common.role}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">
                {t.rolesPage.alwaysOnColumn}
              </th>
              {session.canEditPeople ? (
                <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3" />
              ) : null}
            </tr>
          </thead>
          <tbody>
            {(roles ?? []).map((role) => (
              <RoleRow
                key={role.id}
                canWrite={session.canEditPeople}
                role={{ id: role.id, name: role.name, always_on_duty: role.always_on_duty }}
              />
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
