import { HelpArticle, HelpProblems, HelpSection, HelpSeeAlso, HelpSteps } from "@/components/ayuda/HelpBits";
import { RichText } from "@/lib/i18n/rich";

type Step = { title: string; body: string };
type Problem = { title: string; body: string };
type LinkItem = { href: string; label: string };

export function HelpGuide({
  kicker,
  title,
  lede,
  steps,
  stepsTitle,
  sections = [],
  note,
  problems = [],
  seeAlso = [],
  problemsTitle,
  seeAlsoLabel,
}: {
  kicker: string;
  title: string;
  lede: string;
  steps?: Step[];
  stepsTitle?: string;
  sections?: { title: string; paragraphs: string[] }[];
  note?: string;
  problems?: Problem[];
  seeAlso?: LinkItem[];
  problemsTitle: string;
  seeAlsoLabel: string;
}) {
  return (
    <HelpArticle kicker={kicker} title={title} lede={<RichText text={lede} />}>
      {steps ? (
        stepsTitle ? (
          <HelpSection title={stepsTitle}>
            <HelpSteps steps={steps.map((step) => ({ title: step.title, body: <RichText text={step.body} /> }))} />
          </HelpSection>
        ) : (
          <HelpSteps steps={steps.map((step) => ({ title: step.title, body: <RichText text={step.body} /> }))} />
        )
      ) : null}
      {sections.map((section) => (
        <HelpSection key={section.title} title={section.title}>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>
              <RichText text={paragraph} />
            </p>
          ))}
        </HelpSection>
      ))}
      {problems.length ? (
        <HelpProblems
          title={problemsTitle}
          items={problems.map((item) => ({ title: item.title, body: <RichText text={item.body} /> }))}
        />
      ) : null}
      {note ? <p className="text-sm leading-relaxed text-navy"><RichText text={note} /></p> : null}
      {seeAlso.length ? <HelpSeeAlso label={seeAlsoLabel} links={seeAlso} /> : null}
    </HelpArticle>
  );
}
