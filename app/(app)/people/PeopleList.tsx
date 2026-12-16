"use client";

import { useEffect, useId, useRef, useState } from "react";
import { setPersonHidden, updatePerson } from "../catalog-actions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fill } from "@/lib/i18n/fill";
import { useI18n } from "@/lib/i18n/provider";

export type PeopleListPerson = {
  id: string;
  display_name: string;
  hidden: boolean;
  is_lead: boolean;
  email: string | null;
  roleIds: string[];
  roleNames: string;
};

export type PeopleListRole = { id: string; name: string };

export type PeopleListAccount = { email: string; personId: string | null };

const dialogProps = { closedby: "any" } as React.HTMLAttributes<HTMLDialogElement>;
const switchProps = { switch: "" } as React.InputHTMLAttributes<HTMLInputElement>;

export function PeopleList({
  people,
  roles,
  accounts,
}: {
  people: PeopleListPerson[];
  roles: PeopleListRole[];
  accounts: PeopleListAccount[];
}) {
  const { t } = useI18n();
  const [showHidden, setShowHidden] = useState(false);
  const [editing, setEditing] = useState<PeopleListPerson | null>(null);
  const [hiding, setHiding] = useState<PeopleListPerson | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [hideError, setHideError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const editRef = useRef<HTMLDialogElement>(null);
  const hideRef = useRef<HTMLDialogElement>(null);
  const editTitleId = useId();
  const hideTitleId = useId();
  const hideBodyId = useId();
  const leadId = useId();
  const leadHintId = useId();
  const visible = showHidden ? people : people.filter((person) => !person.hidden);
  const filterLabel = showHidden ? t.people.hideHidden : t.people.showHidden;

  useEffect(() => {
    const dialog = editRef.current;
    if (!dialog || !editing || dialog.open) return;
    dialog.showModal();
  }, [editing]);

  useEffect(() => {
    const dialog = hideRef.current;
    if (!dialog || !hiding || dialog.open) return;
    dialog.showModal();
  }, [hiding]);

  useEffect(() => {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const dialogs = [editRef.current, hideRef.current].filter((dialog) => dialog != null);
    const cleanups: Array<() => void> = [];
    for (const dialog of dialogs) {
      let pressedOutside = false;
      const outside = (event: PointerEvent) => {
        const box = dialog.getBoundingClientRect();
        return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      };
      const onDown = (event: PointerEvent) => {
        pressedOutside = outside(event);
      };
      const onUp = (event: PointerEvent) => {
        if (pressedOutside && outside(event)) dialog.close();
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanups.push(() => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      });
    }
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, []);

  async function reveal(person: PeopleListPerson) {
    setListError(null);
    setRevealingId(person.id);
    try {
      await setPersonHidden(person.id, false);
    } catch (error) {
      setListError(error instanceof Error ? error.message : t.common.actionFailed);
    } finally {
      setRevealingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          aria-pressed={showHidden}
          aria-label={filterLabel}
          title={filterLabel}
          onClick={() => setShowHidden((value) => !value)}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-canvas ${
            showHidden ? "text-navy" : "text-muted hover:text-navy"
          }`}
        >
          {showHidden ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      </div>

      {listError ? <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">{listError}</p> : null}

      <Card className="overflow-x-auto overflow-y-clip">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th scope="col" className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">
                {t.people.person}
              </th>
              <th scope="col" className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">
                {t.common.user}
              </th>
              <th scope="col" className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium">
                {t.people.roles}
              </th>
              <th
                scope="col"
                className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3 font-medium"
                title={t.people.leadHint}
              >
                {t.people.lead}
              </th>
              <th scope="col" className="sticky top-16 z-20 border-b border-line bg-paper px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && people.length > 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-muted">
                  {t.people.emptyVisible}
                </td>
              </tr>
            ) : null}
            {visible.map((person) => (
              <tr
                key={person.id}
                className={`border-b border-line last:border-0 ${person.hidden ? "bg-canvas/60" : ""}`}
              >
                <td className="px-4 py-3 font-medium text-ink">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>{person.display_name}</span>
                    {person.hidden ? <Badge status="pausado">{t.people.hiddenBadge}</Badge> : null}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted">{person.email ?? "—"}</td>
                <td className="px-4 py-3 text-muted">{person.roleNames || "—"}</td>
                <td className="px-4 py-3 text-muted">{person.is_lead ? t.common.yes : t.common.no}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center justify-end">
                    <button
                      type="button"
                      aria-label={fill(t.common.editNamed, { name: person.display_name })}
                      title={t.common.edit}
                      onClick={() => {
                        setEditError(null);
                        setEditing(person);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-navy"
                    >
                      <PencilIcon />
                    </button>
                    <button
                      type="button"
                      aria-label={person.hidden ? t.people.show : t.people.hide}
                      title={person.hidden ? t.people.show : t.people.hide}
                      disabled={revealingId === person.id}
                      onClick={() => {
                        if (person.hidden) {
                          void reveal(person);
                          return;
                        }
                        setHideError(null);
                        setHiding(person);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-navy disabled:opacity-50"
                    >
                      {person.hidden ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <dialog
        ref={editRef}
        aria-labelledby={editTitleId}
        className="people-dialog"
        {...dialogProps}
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
                await updatePerson(editing.id, formData);
                editRef.current?.close();
              } catch (error) {
                setEditError(error instanceof Error ? error.message : t.common.actionFailed);
              }
            }}
          >
            <h1 id={editTitleId} className="text-base font-medium text-ink">
              {fill(t.people.editTitle, { name: editing.display_name })}
            </h1>
            <input type="hidden" name="id" value={editing.id} />
            <Field label={t.people.name}>
              <input
                name="display_name"
                required
                autoFocus
                maxLength={80}
                defaultValue={editing.display_name}
                className={fieldControlClass}
              />
            </Field>
            <Field label={t.common.user}>
              <select name="user_email" defaultValue={editing.email ?? ""} className={fieldControlClass}>
                <option value="">{t.users.unlinked}</option>
                {accountChoices(accounts, editing).map((account) => (
                  <option key={account.email} value={account.email}>
                    {account.email}
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <p className="mb-1 text-sm font-medium text-navy">{t.people.roles}</p>
              <div className="flex flex-wrap gap-2">
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-sm"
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
            <div className="flex items-center justify-between gap-4">
              <div>
                <label htmlFor={leadId} className="block text-sm font-medium text-navy">
                  {t.people.lead}
                </label>
                <p id={leadHintId} className="mt-1 text-sm text-muted">
                  {t.people.leadHint}
                </p>
              </div>
              <span className="person-switch">
                <input
                  id={leadId}
                  type="checkbox"
                  name="is_lead"
                  defaultChecked={editing.is_lead}
                  aria-describedby={leadHintId}
                  {...switchProps}
                />
                <span aria-hidden="true" />
              </span>
            </div>
            {editError ? <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">{editError}</p> : null}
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
      </dialog>

      <dialog
        ref={hideRef}
        aria-labelledby={hideTitleId}
        aria-describedby={hiding ? hideBodyId : undefined}
        className="people-dialog"
        {...dialogProps}
        onClose={() => {
          setHiding(null);
          setHideError(null);
        }}
      >
        {hiding ? (
          <form
            action={async () => {
              setHideError(null);
              try {
                await setPersonHidden(hiding.id, true);
                hideRef.current?.close();
              } catch (error) {
                setHideError(error instanceof Error ? error.message : t.common.actionFailed);
              }
            }}
          >
            <h1 id={hideTitleId} className="text-base font-medium text-ink">
              {fill(t.people.hideTitle, { name: hiding.display_name })}
            </h1>
            <p id={hideBodyId} className="mt-2 text-sm text-muted">
              {t.people.hideBody}
            </p>
            {hideError ? <p className="mt-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-ink">{hideError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" autoFocus onClick={() => hideRef.current?.close()}>
                {t.common.cancel}
              </Button>
              <SubmitButton variant="danger" pendingLabel={t.common.wait}>
                {t.people.hide}
              </SubmitButton>
            </div>
          </form>
        ) : null}
      </dialog>
    </div>
  );
}

function accountChoices(accounts: PeopleListAccount[], person: PeopleListPerson) {
  const choices = accounts.filter((account) => !account.personId || account.personId === person.id);
  if (person.email && !choices.some((account) => account.email === person.email)) {
    choices.unshift({ email: person.email, personId: person.id });
  }
  return choices.sort((a, b) => a.email.localeCompare(b.email, "es"));
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path strokeLinecap="round" d="M3 3l18 18" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.6 6.1A10.4 10.4 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-3.2 4.1M6.1 6.2C3.6 8 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1"
      />
      <path strokeLinecap="round" d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      <path strokeLinecap="round" d="M12 20h9" />
    </svg>
  );
}
