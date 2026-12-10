import { createProject } from "../../project-actions";
import { ConfirmProjectField } from "@/components/ConfirmProjectControl";
import { ProjectContractFields } from "@/components/ProjectContractFields";
import { ProjectFields } from "@/components/ProjectFields";
import { Field, fieldControlClass } from "@/components/ui/Field";
import { SubmitButton } from "@/components/ui/SubmitButton";

export function NewProjectForm({ clients }: { clients: { id: string; name: string }[] }) {
  return (
    <form action={createProject} className="space-y-4">
      <ProjectFields clients={clients} requireKindChoice />
      <ProjectContractFields />
      <Field label="Estado">
        <select name="status" className={fieldControlClass}>
          <option value="en_curso">En curso</option>
          <option value="pausado">Pausado</option>
          <option value="mantenimiento">Mantenimiento</option>
          <option value="finalizado">Finalizado</option>
        </select>
      </Field>
      <ConfirmProjectField />
      <SubmitButton variant="primary" pendingLabel="Creando…">
        Crear proyecto
      </SubmitButton>
    </form>
  );
}
