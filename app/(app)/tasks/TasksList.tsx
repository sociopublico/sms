"use client";

import { useId, useRef, useState } from "react";
import { archiveTask, upsertTask } from "../catalog-actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CatalogDialog } from "@/components/ui/CatalogDialog";
import { ColorSwatch } from "@/components/ui/ColorSwatch";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { PencilButton } from "@/components/ui/PencilButton";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export type TasksListTask = {
  id: string;
  name: string;
  color: string;
  roleIds: string[];
  roleNames: string;
};

export type TasksListRole = { id: string; name: string };

export function TasksList({
  tasks,
  roles,
  canWrite,
}: {
  tasks: TasksListTask[];
  roles: TasksListRole[];
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<TasksListTask | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const editRef = useRef<HTMLDialogElement>(null);
  const editTitleId = useId();

  return (
    <>
      <Card className="sms-card-table overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[36rem] sms-table">
          <thead>
            <tr className="text-left">
              <th className="sticky top-[var(--sticky-top)] z-20 bg-[var(--fondo-alt)] px-4 py-3">{t.common.task}</th>
              <th className="sticky top-[var(--sticky-top)] z-20 bg-[var(--fondo-alt)] px-4 py-3">{t.common.roles}</th>
              {canWrite ? <th className="sticky top-[var(--sticky-top)] z-20 bg-[var(--fondo-alt)] px-4 py-3" /> : null}
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id}>
                <td className="px-4 py-3">
                  <span className="mr-2 inline-block h-3 w-3" style={{ background: task.color }} />
                  {task.name}
                </td>
                <td className="px-4 py-3 text-muted">{task.roleNames || "—"}</td>
                {canWrite ? (
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end">
                      <PencilButton
                        name={task.name}
                        onClick={() => {
                          setEditError(null);
                          setEditing(task);
                        }}
                      />
                      <ConfirmDelete label={task.name} action={archiveTask.bind(null, task.id)} />
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <CatalogDialog
        dialogRef={editRef}
        labelledBy={editTitleId}
        open={Boolean(editing)}
        onClose={() => {
          setEditing(null);
          setEditError(null);
        }}
      >
        {editing ? (
          <form
            key={editing.id}
            className="space-y-4"
            action={async (formData) => {
              setEditError(null);
              try {
                await upsertTask(formData);
                editRef.current?.close();
              } catch (error) {
                setEditError(error instanceof Error ? error.message : t.common.actionFailed);
              }
            }}
          >
            <h1 id={editTitleId} className="text-base font-medium text-ink">
              {fill(t.tasks.editTitle, { name: editing.name })}
            </h1>
            <input type="hidden" name="id" value={editing.id} />
            <Field label={t.common.name}>
              <input
                name="name"
                required
                autoFocus
                defaultValue={editing.name}
                className={fieldControlClass}
              />
            </Field>
            <div>
              <p className="mb-2 text-sm font-medium text-navy">{t.tasks.color}</p>
              <ColorSwatch defaultValue={editing.color} />
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-navy">{t.common.roles}</p>
              <div className="flex flex-wrap gap-2">
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 border border-[var(--borde)] bg-[var(--superficie)] px-3 py-1.5"
                  >
                    <input
                      type="checkbox"
                      name="role_ids"
                      value={role.id}
                      defaultChecked={editing.roleIds.includes(role.id)}
                    />
                    {role.name}
                  </label>
                ))}
              </div>
            </div>
            {editError ? <p className="bg-[var(--feedback-error)] px-3 py-2 text-sm text-ink">{editError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => editRef.current?.close()}>
                {t.common.cancel}
              </Button>
              <SubmitButton variant="primary" pendingLabel={t.common.saving}>
                {t.common.save}
              </SubmitButton>
            </div>
          </form>
        ) : null}
      </CatalogDialog>
    </>
  );
}
