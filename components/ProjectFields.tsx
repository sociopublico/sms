"use client";

import { useMemo, useState } from "react";
import { ClientSelect } from "@/components/ClientSelect";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { buildProjectCode } from "@/lib/project-code";
import { useI18n } from "@/lib/i18n/provider";

const NEW_CLIENT = "__new__";

function suggestedCode(
  kind: string,
  projectName: string,
  clientName: string | null,
  contractSignedOn: string,
) {
  if (kind !== "client" && kind !== "internal") return "";
  return buildProjectCode(kind, projectName, clientName, contractSignedOn);
}

export function ProjectFields({
  clients,
  defaultKind = "",
  defaultClientId = "",
  defaultName = "",
  defaultCode = "",
  defaultContractSignedOn = "",
  defaultFichaUrl = "",
  requireKindChoice = false,
}: {
  clients: { id: string; name: string }[];
  defaultKind?: string;
  defaultClientId?: string;
  defaultName?: string;
  defaultCode?: string;
  defaultContractSignedOn?: string;
  defaultFichaUrl?: string;
  requireKindChoice?: boolean;
}) {
  const { t } = useI18n();
  const clientOptions = clients.filter((client) => client.name !== "Interno");
  const initialClientName =
    defaultKind === "client"
      ? (clientOptions.find((client) => client.id === defaultClientId)?.name ?? null)
      : null;
  const initialSuggested = suggestedCode(
    defaultKind,
    defaultName,
    initialClientName,
    defaultContractSignedOn,
  );

  const [kind, setKind] = useState(defaultKind);
  const [projectName, setProjectName] = useState(defaultName);
  const [clientId, setClientId] = useState(defaultClientId);
  const [newClientName, setNewClientName] = useState("");
  const [contractSignedOn, setContractSignedOn] = useState(defaultContractSignedOn);
  const [code, setCode] = useState(defaultCode || initialSuggested);
  const [codeTouched, setCodeTouched] = useState(
    Boolean(defaultCode && defaultCode !== initialSuggested),
  );

  const isClient = kind === "client";

  const selectedClientName = useMemo(() => {
    if (kind === "internal") return null;
    if (clientId === NEW_CLIENT) return newClientName.trim() || null;
    return clientOptions.find((client) => client.id === clientId)?.name ?? null;
  }, [kind, clientId, newClientName, clientOptions]);

  function applySuggestion(
    nextKind: string,
    nextName: string,
    nextClientName: string | null,
    nextSignedOn: string,
  ) {
    if (codeTouched) return;
    setCode(suggestedCode(nextKind, nextName, nextClientName, nextSignedOn));
  }

  return (
    <>
      <Field label={t.projectForm.projectName} required>
        <input
          name="name"
          value={projectName}
          onChange={(event) => {
            const next = event.target.value;
            setProjectName(next);
            applySuggestion(kind, next, selectedClientName, contractSignedOn);
          }}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.type} required>
        <select
          name="kind"
          required
          value={kind}
          onChange={(event) => {
            const next = event.target.value;
            setKind(next);
            if (next !== "client") {
              setClientId("");
              setNewClientName("");
              applySuggestion(next, projectName, null, contractSignedOn);
            } else {
              const clientName =
                clientId === NEW_CLIENT
                  ? newClientName.trim() || null
                  : (clientOptions.find((client) => client.id === clientId)?.name ?? null);
              applySuggestion(next, projectName, clientName, contractSignedOn);
            }
          }}
          className={fieldControlClass}
        >
          {requireKindChoice ? <option value="">{t.projectForm.chooseType}</option> : null}
          <option value="client">{t.kind.client}</option>
          <option value="internal">{t.kind.internal}</option>
        </select>
      </Field>
      {isClient ? (
        <Field label={t.projectForm.client} required>
          <ClientSelect
            clients={clientOptions}
            value={clientId}
            onChange={(nextId) => {
              setClientId(nextId);
              const clientName =
                nextId === NEW_CLIENT
                  ? newClientName.trim() || null
                  : (clientOptions.find((client) => client.id === nextId)?.name ?? null);
              applySuggestion(kind, projectName, clientName, contractSignedOn);
            }}
            newClientName={newClientName}
            onNewClientNameChange={(nextName) => {
              setNewClientName(nextName);
              if (clientId === NEW_CLIENT) {
                applySuggestion(kind, projectName, nextName.trim() || null, contractSignedOn);
              }
            }}
          />
        </Field>
      ) : null}
      <Field label={t.projectForm.signedOnLong} required>
        <input
          name="contract_signed_on"
          type="date"
          value={contractSignedOn}
          onChange={(event) => {
            const next = event.target.value;
            setContractSignedOn(next);
            applySuggestion(kind, projectName, selectedClientName, next);
          }}
          className={fieldControlClass}
        />
      </Field>
      <Field label={t.projectForm.contractId} required>
        <input
          name="code"
          required
          value={code}
          onChange={(event) => {
            setCodeTouched(true);
            setCode(event.target.value);
          }}
          placeholder=""
          title={t.projectForm.codeHint}
          className={fieldControlClass}
        />
        <span className="mt-1 block text-xs font-normal text-muted">
          {t.projectForm.codeBuilt}
        </span>
      </Field>
      <Field label={t.projectForm.spreadsheetUrl}>
        <input
          name="ficha_url"
          defaultValue={defaultFichaUrl}
          className={fieldControlClass}
        />
      </Field>
    </>
  );
}
