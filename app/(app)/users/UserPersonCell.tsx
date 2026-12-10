"use client";

import { setUserPerson } from "../user-actions";
import { FormSelect } from "@/components/ui/FormSelect";
import { useI18n } from "@/lib/i18n/provider";

export type PersonOption = { id: string; display_name: string };

export function UserPersonCell({
  email,
  personId,
  people,
}: {
  email: string;
  personId: string | null;
  people: PersonOption[];
}) {
  const { t } = useI18n();
  return (
    <FormSelect
      defaultValue={personId ?? ""}
      placeholder={t.users.unlinked}
      options={[
        { value: "", label: t.users.unlinked },
        ...people.map((person) => ({
          value: person.id,
          label: person.display_name,
        })),
      ]}
      onChange={(next) => {
        void setUserPerson(email, next || null);
      }}
    />
  );
}
