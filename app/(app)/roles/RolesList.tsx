"use client";

import { useId, useRef, useState } from "react";
import { archiveRole, upsertRole } from "../catalog-actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CatalogDialog } from "@/components/ui/CatalogDialog";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { PencilButton } from "@/components/ui/PencilButton";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export type RolesListRole = {
  id: string;
  name: string;
  always_on_duty: boolean;
};

export function RolesList({ roles, canWrite }: { roles: RolesListRole[]; canWrite: boolean }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState<RolesListRole | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const editRef = useRef<HTMLDialogElement>(null);
  const editTitleId = useId();

  return (
    <>
      <Card className="sms-card-table overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[28rem] sms-table">
          <thead>
            <tr className="text-left">
              <th className="sticky top-[var(--sticky-top)] z-20 bg-[var(--fondo-alt)] px-4 py-3">{t.common.role}</th>
              <th className="sticky top-[var(--sticky-top)] z-20 bg-[var(--fondo-alt)] px-4 py-3">
                {t.rolesPage.alwaysOnColumn}
              </th>
              {canWrite ? <th className="sticky top-[var(--sticky-top)] z-20 bg-[var(--fondo-alt)] px-4 py-3" /> : null}
            </tr>
          </thead>
          <tbody>
            {roles.map((role) => (
              <tr key={role.id}>
                <td className="px-4 py-3 font-medium text-ink">{role.name}</td>
                <td className="px-4 py-3">
                  <Badge status={role.always_on_duty ? "en_curso" : "pausado"}>
                    {role.always_on_duty ? t.common.yes : t.common.no}
                  </Badge>
                </td>
                {canWrite ? (
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end">
                      <PencilButton
                        name={role.name}
                        onClick={() => {
                          setEditError(null);
                          setEditing(role);
                        }}
                      />
                      <ConfirmDelete label={role.name} action={archiveRole.bind(null, role.id)} />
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
                await upsertRole(formData);
                editRef.current?.close();
              } catch (error) {
                setEditError(error instanceof Error ? error.message : t.common.actionFailed);
              }
            }}
          >
            <h1 id={editTitleId} className="text-base font-medium text-ink">
              {fill(t.rolesPage.editTitle, { name: editing.name })}
            </h1>
            <input type="hidden" name="id" value={editing.id} />
            <Field label={t.rolesPage.name}>
              <input
                name="name"
                required
                autoFocus
                defaultValue={editing.name}
                className={fieldControlClass}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="always_on_duty" defaultChecked={editing.always_on_duty} />
              {t.rolesPage.alwaysOnCheck}
            </label>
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
