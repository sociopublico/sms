"use client";

import { useState } from "react";
import { updateWorkstream } from "@/app/(app)/project-actions";
import { STATUS_OPTIONS, statusText } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/provider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, fieldControlClass } from "@/components/ui/Field";

export function WorkstreamEditor({
  workstreamId,
  name,
  status,
  canWrite,
}: {
  workstreamId: string;
  name: string;
  status: string;
  canWrite: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const { t } = useI18n();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Badge status={status}>{statusText(status, t.status)}</Badge>
        {canWrite ? (
          <Button type="button" variant="ghost" onClick={() => setEditing((value) => !value)}>
            {editing ? t.common.close : t.common.edit}
          </Button>
        ) : null}
      </div>

      {editing && canWrite ? (
        <Card className="p-5">
          <form
            action={async (formData) => {
              await updateWorkstream(formData);
              setEditing(false);
            }}
            className="space-y-4"
          >
            <input type="hidden" name="id" value={workstreamId} />
            <Field label={t.workstream.name}>
              <input name="name" required defaultValue={name} className={fieldControlClass} />
            </Field>
            <Field label={t.workstream.status}>
              <select name="status" defaultValue={status} className={fieldControlClass}>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {statusText(option, t.status)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="primary">
                {t.common.save}
              </Button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="cursor-pointer text-sm text-navy hover:text-cyan"
              >
                Cancelar
              </button>
            </div>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
