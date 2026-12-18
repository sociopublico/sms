import { requirePeopleEditor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { upsertTask } from "../catalog-actions";
import { TasksList, type TasksListTask } from "./TasksList";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ColorSwatch } from "@/components/ui/ColorSwatch";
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

  const rows: TasksListTask[] = (tasks ?? []).map((task) => {
    const links = task.task_roles ?? [];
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
      id: task.id,
      name: task.name,
      color: task.color,
      roleIds,
      roleNames,
    };
  });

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
                    className="flex items-center gap-2 border border-[var(--borde)] bg-[var(--superficie)] px-3 py-1.5"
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
      <TasksList
        tasks={rows}
        roles={(roles ?? []).map((role) => ({ id: role.id, name: role.name }))}
        canWrite={session.canEditPeople}
      />
    </div>
  );
}
