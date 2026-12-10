import { HelpGuide } from "@/components/ayuda/HelpGuide";
import { getI18n } from "@/lib/i18n/server";

export default async function PmsPage() {
  const { t } = await getI18n();
  const page = t.help.pms;
  return (
    <HelpGuide
      kicker={page.kicker}
      title={page.title}
      lede={page.lede}
      steps={[...page.steps]}
      sections={[{ title: page.retentionTitle, paragraphs: [page.retention] }]}
      problems={[...page.problems]}
      seeAlso={[...page.seeAlso]}
      problemsTitle={t.helpChrome.problems}
      seeAlsoLabel={t.helpChrome.seeAlso}
    />
  );
}