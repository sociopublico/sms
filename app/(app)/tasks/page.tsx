import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { archiveTask, upsertTask } from "../catalog-actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ColorSwatch } from "@/components/ui/ColorSwatch";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { getI18n } from "@/lib/i18n/server";

export default async function TasksPage() {
  const session = await requirePeopleEditor();
  const { t } = await getI18n();
  const supabase = await createClient();
  const [{ data: tasks }, { data: roles }] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, name, color, task_roles(role_id, roles(name))")
      .is("deleted_at", null)
      .order("name"),
    supabase.from("roles").select("id, name").is("deleted_at", null).order("name"),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.tasks.title}
        description={t.tasks.description}
      />
      {session.canEditPeople ? (
        <Card className="p-5">
          <form action={upsertTask} className="space-y-4">
            <Field label={t.tasks.new} className="max-w-sm">
              <input name="name" required placeholder={t.tasks.new} className={fieldControlClass} />
            </Field>
            <div>
              <p className="mb-2 text-sm font-medium text-navy">{t.tasks.color}</p>
              <ColorSwatch />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-navy">{t.common.roles}</p>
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
            <Button type="submit">{t.tasks.save}</Button>
          </form>
        </Card>
      ) : null}
      <Card className="overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">{t.common.task}</th>
              <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">{t.common.roles}</th>
              {session.canEditPeople ? (
                <th className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3" />
              ) : null}
            </tr>
          </thead>
          <tbody>
            {(tasks ?? []).map((task) => {
              const roleNames = (task.task_roles ?? [])
                .map((tr) => {
                  const rel = tr.roles as { name: string } | { name: string }[] | null;
                  if (Array.isArray(rel)) return rel[0]?.name;
                  return rel?.name;
                })
                .filter(Boolean)
                .join(", ");
              return (
                <tr key={task.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <span
                      className="mr-2 inline-block h-3 w-3 rounded-sm"
                      style={{ background: task.color }}
                    />
                    {task.name}
                  </td>
                  <td className="px-4 py-3 text-muted">{roleNames || "—"}</td>
                  {session.canEditPeople ? (
                    <td className="px-4 py-3 text-right">
                      <ConfirmDelete label={task.name} action={archiveTask.bind(null, task.id)} />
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
