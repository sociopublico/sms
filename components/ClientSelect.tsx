"use client";

import { fieldControlClass } from "@/components/ui/Field";
import { useI18n } from "@/lib/i18n/provider";

const NEW = "__new__";

export function ClientSelect({
  clients,
  value,
  onChange,
  newClientName = "",
  onNewClientNameChange,
}: {
  clients: { id: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
  newClientName?: string;
  onNewClientNameChange?: (value: string) => void;
}) {
  const { t } = useI18n();
  const isNew = value === NEW;

  return (
    <span className="block space-y-2">
      <select
        name="client_id"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={!isNew}
        className={fieldControlClass}
      >
        <option value="">{t.projectForm.chooseClient}</option>
        {clients.map((client) => (
          <option key={client.id} value={client.id}>
            {client.name}
          </option>
        ))}
        <option value={NEW}>{t.projectForm.newClientOption}</option>
      </select>
      {isNew ? (
        <input
          name="new_client_name"
          required
          value={newClientName}
          onChange={(event) => onNewClientNameChange?.(event.target.value)}
          placeholder={t.projectForm.newClient}
          className={fieldControlClass}
        />
      ) : null}
    </span>
  );
}
