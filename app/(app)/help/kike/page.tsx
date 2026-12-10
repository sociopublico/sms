import { HelpGuide } from "@/components/ayuda/HelpGuide";
import { getI18n } from "@/lib/i18n/server";

export default async function KikePage() {
  const { t } = await getI18n();
  const page = t.help.kike;
  return (
    <HelpGuide
      kicker={page.kicker}
      title={page.title}
      lede={page.lede}
      stepsTitle={page.fichaTitle}
      steps={[...page.steps]}
      sections={[{ title: page.hoursTitle, paragraphs: [page.hours] }]}
      problems={[...page.problems]}
      seeAlso={[...page.seeAlso]}
      problemsTitle={t.helpChrome.problems}
      seeAlsoLabel={t.helpChrome.seeAlso}
    />
  );
}
