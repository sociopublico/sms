import { createClient } from "@/lib/supabase/server";
import { requireProjectCreator } from "@/lib/auth";
import { NewProjectForm } from "./NewProjectForm";
import { getI18n } from "@/lib/i18n/server";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

export default async function NewProjectPage() {
  await requireProjectCreator();
  const { t } = await getI18n();
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, name").order("name");

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader
        title={t.projects.new}
        description={t.projects.newDescription}
      />
      <Card className="p-6">
        <NewProjectForm clients={clients ?? []} />
      </Card>
    </div>
  );
}
