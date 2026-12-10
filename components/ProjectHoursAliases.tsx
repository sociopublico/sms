"use client";

import { useMemo, useState, useTransition } from "react";
import { linkProjectAlias, unlinkProjectAlias } from "@/app/(app)/hours-actions";
import { callAction } from "@/lib/action-error";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export type UnmatchedHoursLabel = {
  rawClientLabel: string;
  rawProjectLabel: string;
  entryCount: number;
};

export type ProjectAliasRow = {
  id: string;
  alias: string;
  clientHint: string | null;
};

function labelKey(item: UnmatchedHoursLabel) {
  return `${item.rawClientLabel}\t${item.rawProjectLabel}`;
}

function sortUnmatched(items: UnmatchedHoursLabel[]) {
  return [...items].sort((a, b) => {
    const client = a.rawClientLabel.localeCompare(b.rawClientLabel, "es", { sensitivity: "base" });
    if (client !== 0) return client;
    return a.rawProjectLabel.localeCompare(b.rawProjectLabel, "es", { sensitivity: "base" });
  });
}

export function ProjectHoursAliases({
  projectId,
  aliases,
  unmatched,
  unmatchedTruncated = false,
  canWrite,
}: {
  projectId: string;
  aliases: ProjectAliasRow[];
  unmatched: UnmatchedHoursLabel[];
  unmatchedTruncated?: boolean;
  canWrite: boolean;
}) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  const [alias, setAlias] = useState("");
  const [client, setClient] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sorted = useMemo(() => sortUnmatched(unmatched), [unmatched]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((item) => {
      const clientName = item.rawClientLabel.toLowerCase();
      const projectName = item.rawProjectLabel.toLowerCase();
      return clientName.includes(q) || projectName.includes(q);
    });
  }, [sorted, query]);

  function onPickChange(value: string) {
    setPick(value);
    if (!value) return;
    const [rawClient, rawProject] = value.split("\t");
    setClient(rawClient || "");
    setAlias(rawProject || "");
  }

  function submitLink(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const formData = new FormData();
    formData.set("project_id", projectId);
    const [rawClient, rawProject] = pick ? pick.split("\t") : [client, alias];
    formData.set("raw_client_label", (rawClient || client).trim());
    formData.set("raw_project_label", (rawProject || alias).trim());
    formData.set("alias", alias.trim() || rawProject || "");
    startTransition(async () => {
      try {
        await callAction(linkProjectAlias(formData));
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.aliases.linkFailed);
      }
    });
  }

  function removeAlias(aliasId: string) {
    setError(null);
    const formData = new FormData();
    formData.set("alias_id", aliasId);
    formData.set("project_id", projectId);
    startTransition(async () => {
      try {
        await callAction(unlinkProjectAlias(formData));
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.aliases.unlinkFailed);
      }
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading
          title={t.aliases.title}
          count={aliases.length}
          hint={t.aliases.hint}
        />
        <Button type="button" variant="ghost" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? t.aliases.hide : t.aliases.show}
        </Button>
      </div>

      {open && aliases.length ? (
        <ul className="space-y-2">
          {aliases.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
            >
              <div>
                <p className="text-sm font-medium text-ink">{row.alias}</p>
                {row.clientHint ? (
                  <p className="text-xs text-muted">{fill(t.aliases.sheetClientLine, { name: row.clientHint })}</p>
                ) : null}
              </div>
              {canWrite ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="!px-3 !py-1.5 !text-xs"
                  disabled={pending}
                  onClick={() => removeAlias(row.id)}
                >
                  {t.aliases.removeShort}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : open ? (
        <p className="text-sm text-muted">{t.aliases.empty}</p>
      ) : null}

      {open && canWrite ? (
        <form onSubmit={submitLink} className="space-y-3 rounded-xl border border-line bg-paper p-4">
          {unmatched.length ? (
            <div className="space-y-2">
              <Field label={t.aliases.search}>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={fieldControlClass}
                  placeholder={t.aliases.searchPlaceholder}
                />
              </Field>
              <Field label={t.aliases.none}>
                <select
                  value={pick}
                  onChange={(e) => onPickChange(e.target.value)}
                  className={fieldControlClass}
                  size={Math.min(10, Math.max(4, filtered.length + 1))}
                >
                  <option value="">{t.common.choose}</option>
                  {filtered.map((item) => (
                    <option key={labelKey(item)} value={labelKey(item)}>
                      {item.rawClientLabel ? `${item.rawClientLabel} · ` : ""}
                      {item.rawProjectLabel} ({item.entryCount})
                    </option>
                  ))}
                </select>
              </Field>
              {query && !filtered.length ? (
                <p className="text-sm text-muted">{fill(t.aliases.noMatch, { query })}</p>
              ) : (
                <p className="text-sm text-muted">
                  {fill(t.aliases.nameCount, { filtered: filtered.length, total: sorted.length })}
                  {unmatchedTruncated ? t.aliases.truncatedBit : ""}
                </p>
              )}
              {unmatchedTruncated ? (
                <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">{t.aliases.truncated}</p>
              ) : null}
            </div>
          ) : null}
          <Field label={t.aliases.sheetName}>
            <input
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              className={fieldControlClass}
              placeholder={t.aliases.sheetNamePlaceholder}
              required
            />
          </Field>
          <Field label={t.aliases.sheetClient}>
            <input
              value={client}
              onChange={(e) => setClient(e.target.value)}
              className={fieldControlClass}
              placeholder={t.aliases.sheetClientPlaceholder}
            />
          </Field>
          {error ? <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">{error}</p> : null}
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? t.aliases.linking : t.aliases.link}
          </Button>
        </form>
      ) : null}
    </section>
  );
}
