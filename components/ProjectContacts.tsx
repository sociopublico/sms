import { addProjectContact, removeProjectContact } from "@/app/(app)/project-actions";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";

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

export function ProjectContacts({
  projectId,
  canWrite,
  contacts,
}: {
  projectId: string;
  canWrite: boolean;
  contacts: ProjectContact[];
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-medium text-ink">Contactos cliente</h3>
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
                    <SubmitButton variant="ghost" pendingLabel="Quitando…" className="!px-3 !py-1.5 !text-xs">
                      Quitar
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
        <p className="text-sm text-muted">Todavía no hay contactos del cliente.</p>
      )}
      {canWrite ? (
        <details className="rounded-xl border border-line bg-paper p-4">
          <summary className="cursor-pointer text-sm font-medium text-navy">Agregar contacto</summary>
          <form action={addProjectContact} className="mt-3 space-y-3">
          <input type="hidden" name="project_id" value={projectId} />
          <Field label="Nombre">
            <input name="name" required className={fieldControlClass} />
          </Field>
          <Field label="Tipo de contacto">
            <input name="contact_type" className={fieldControlClass} />
          </Field>
          <Field label="Cargo">
            <input name="job_title" className={fieldControlClass} />
          </Field>
          <Field label="Email">
            <input name="email" type="email" className={fieldControlClass} />
          </Field>
          <Field label="Teléfono">
            <input name="phone" className={fieldControlClass} />
          </Field>
          <Field label="Comentario">
            <input name="comment" className={fieldControlClass} />
          </Field>
          <SubmitButton variant="primary" pendingLabel="Agregando…">
            Agregar contacto
          </SubmitButton>
          </form>
        </details>
      ) : null}
    </section>
  );
}
