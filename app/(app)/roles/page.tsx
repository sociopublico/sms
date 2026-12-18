import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { upsertRole } from "../catalog-actions";
import { RolesList } from "./RolesList";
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
      <RolesList
        canWrite={session.canEditPeople}
        roles={(roles ?? []).map((role) => ({
          id: role.id,
          name: role.name,
          always_on_duty: role.always_on_duty,
        }))}
      />
    </div>
  );
}
