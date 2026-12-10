"use client";

import { useState } from "react";
import { AddWorkstreamForm } from "@/components/AddWorkstreamForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useI18n } from "@/lib/i18n/provider";

export function AddWorkstreamSection({ projectId }: { projectId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-4">
      {open ? (
        <Card className="p-6">
          <h3 className="mb-3 text-sm font-medium text-muted">{t.workstream.add}</h3>
          <AddWorkstreamForm projectId={projectId} />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-3 cursor-pointer text-xs text-muted hover:text-cyan"
          >
            {t.common.cancel}
          </button>
        </Card>
      ) : (
        <Button type="button" variant="ghost" onClick={() => setOpen(true)} aria-expanded={false}>
          {t.workstream.add}
        </Button>
      )}
    </div>
  );
}
