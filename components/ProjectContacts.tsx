import { addProjectContact, removeProjectContact } from "@/app/(app)/project-actions";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { getI18n } from "@/lib/i18n/server";

export type ProjectContact = {
  id: string;
  name: string;
  contact_type: string | null;
  job_title: string | null;
  email: string | null;
  phone: string | null;
  comment: string | null;
};

function dash(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "—";
}

export async function ProjectContacts({
  projectId,
  canWrite,
  contacts,
}: {
  projectId: string;
  canWrite: boolean;
  contacts: ProjectContact[];
}) {
  const { t } = await getI18n();
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-medium text-ink">{t.contacts.clientTitle}</h3>
      {contacts.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
          {contacts.map((contact) => (
            <li key={contact.id} className="space-y-1 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium text-ink">{contact.name}</p>
                {canWrite ? (
                  <form action={removeProjectContact}>
                    <input type="hidden" name="project_id" value={projectId} />
                    <input type="hidden" name="contact_id" value={contact.id} />
                    <SubmitButton variant="ghost" pendingLabel={t.contacts.removing} className="!px-3 !py-1.5 !text-xs">
                      {t.contacts.removeShort}
                    </SubmitButton>
                  </form>
                ) : null}
              </div>
              <p className="text-muted">
                {dash(contact.contact_type)} · {dash(contact.job_title)}
              </p>
              <p className="text-muted">
                {dash(contact.email)}
                {contact.phone?.trim() ? ` · ${contact.phone.trim()}` : ""}
              </p>
              {contact.comment?.trim() ? <p className="whitespace-pre-wrap text-ink">{contact.comment}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t.contacts.empty}</p>
      )}
      {canWrite ? (
        <details className="rounded-xl border border-line bg-paper p-4">
          <summary className="cursor-pointer text-sm font-medium text-navy">{t.contacts.add}</summary>
          <form action={addProjectContact} className="mt-3 space-y-3">
          <input type="hidden" name="project_id" value={projectId} />
          <Field label={t.contacts.name}>
            <input name="name" required className={fieldControlClass} />
          </Field>
          <Field label={t.contacts.type}>
            <input name="contact_type" className={fieldControlClass} />
          </Field>
          <Field label={t.contacts.job}>
            <input name="job_title" className={fieldControlClass} />
          </Field>
          <Field label={t.contacts.email}>
            <input name="email" type="email" className={fieldControlClass} />
          </Field>
          <Field label={t.contacts.phone}>
            <input name="phone" className={fieldControlClass} />
          </Field>
          <Field label={t.contacts.comment}>
            <input name="comment" className={fieldControlClass} />
          </Field>
          <SubmitButton variant="primary" pendingLabel={t.contacts.adding}>
            {t.contacts.add}
          </SubmitButton>
          </form>
        </details>
      ) : null}
    </section>
  );
}
