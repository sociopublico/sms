import { HelpArticle, HelpSection, HelpSeeAlso } from "@/components/ayuda/HelpBits";
import { getI18n } from "@/lib/i18n/server";
import { RichText } from "@/lib/i18n/rich";

export default async function AyudaHomePage() {
  const { t } = await getI18n();
  const page = t.help.home;

  return (
    <HelpArticle kicker={page.kicker} title={page.title} lede={page.lede}>
      <HelpSection title={page.clientTitle}>
        {page.client.map((paragraph) => (
          <p key={paragraph}>
            <RichText text={paragraph} />
          </p>
        ))}
      </HelpSection>
      <HelpSection title={page.hoursTitle}>
        {page.hours.map((paragraph) => (
          <p key={paragraph}>
            <RichText text={paragraph} />
          </p>
        ))}
        <p>
          <RichText text={page.hoursLinks} />
        </p>
      </HelpSection>
      <HelpSection title={page.whoTitle}>
        {page.who.map((paragraph) => (
          <p key={paragraph}>
            <RichText text={paragraph} />
          </p>
        ))}
      </HelpSection>
      <HelpSection title={page.menuTitle}>
        <div className="sms-table-frame overflow-x-auto">
          <table className="w-full min-w-[36rem] sms-table">
            <caption className="sr-only">{page.menuCaption}</caption>
            <thead>
              <tr className="text-left">
                {page.menuHeaders.map((header) => (
                  <th key={header} className="bg-[var(--fondo-alt)] px-3 py-2">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-navy">
              {page.menuRows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) =>
                    index === 0 ? (
                      <th key={index} className="px-3 py-2 text-left font-medium text-ink">
                        {cell}
                      </th>
                    ) : (
                      <td key={index} className="px-3 py-2">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {page.menuAfter.map((paragraph) => (
          <p key={paragraph}>
            <RichText text={paragraph} />
          </p>
        ))}
      </HelpSection>
      <HelpSeeAlso label={t.helpChrome.seeAlso} links={[...page.seeAlso]} />
    </HelpArticle>
  );
}
