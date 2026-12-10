import { HelpGuide } from "@/components/ayuda/HelpGuide";
import { getI18n } from "@/lib/i18n/server";

export default async function HorasProyectoNuevoPage() {
  const { t } = await getI18n();
  const page = t.help.newHours;
  return (
    <HelpGuide
      kicker={page.kicker}
      title={page.title}
      lede={page.lede}
      steps={[...page.steps]}
      problems={[...page.problems]}
      seeAlso={[...page.seeAlso]}
      problemsTitle={t.helpChrome.problems}
      seeAlsoLabel={t.helpChrome.seeAlso}
    />
  );
}
