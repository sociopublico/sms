"use client";

import { createWorkstream } from "@/app/(app)/project-actions";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { useI18n } from "@/lib/i18n/provider";

export function AddWorkstreamForm({ projectId }: { projectId: string }) {
  const { t } = useI18n();
  return (
    <form id="nuevo-workstream" action={createWorkstream} className="space-y-4 scroll-mt-24">
      <input type="hidden" name="project_id" value={projectId} />
      <Field label={t.workstream.name}>
        <input name="workstream_name" required className={fieldControlClass} />
      </Field>
      <Field label={t.workstream.status}>
        <select name="status" className={fieldControlClass}>
          <option value="en_curso">{t.status.en_curso}</option>
          <option value="pausado">{t.status.pausado}</option>
          <option value="mantenimiento">{t.workstream.maintenanceLong}</option>
        </select>
      </Field>
      <Button type="submit" variant="primary">
        {t.workstream.add}
      </Button>
    </form>
  );
}
