import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { buttonClass } from "@/components/ui/Button";
import { getI18n } from "@/lib/i18n/server";
import { RichText } from "@/lib/i18n/rich";

const MAIL =
  "mailto:enrique@sociopublico.com?cc=sonia@sociopublico.com,ignacio@sociopublico.com&subject=Horas%20Toggl%20%E2%80%94%20tu%20nombre%20%E2%80%94%20mes%20y%20a%C3%B1o&body=Hola%20Enrique%2C%0A%0AAdjunto%20el%20CSV%20de%20Toggl.%20El%20mail%20no%20adjunta%20el%20archivo%20solo%3A%20hay%20que%20sumarlo%20a%20mano.%0A";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.reportTitle, description: t.meta.reportDescription };
}

function Shot({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-paper">
      <img src={src} alt={alt} className="w-full bg-canvas" />
      <figcaption className="px-4 py-3 text-xs leading-relaxed text-muted">{caption}</figcaption>
    </figure>
  );
}

export default async function ReportarHorasPage() {
  const { t } = await getI18n();
  const page = t.report;

  return (
    <div className="mx-auto min-h-full max-w-3xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-3 text-sm text-ink">
          <BrandMark className="h-8 w-8" />
          Socio Management System
        </Link>
        <div className="flex items-center gap-4">
          <LocaleSwitch />
          <Link href="/" className="text-sm font-medium text-cyan hover:underline">
            {t.common.goToSms}
          </Link>
        </div>
      </header>

      <article className="mt-10 space-y-12">
        <header className="space-y-3">
          <p className="text-sm text-muted">{page.kicker}</p>
          <h1 className="text-[1.75rem] leading-tight font-medium tracking-tight text-ink">{page.title}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">{page.lede}</p>
        </header>

        <nav aria-label={page.navLabel} className="text-sm text-navy">
          {page.nav.map((item, index) => (
            <span key={item.href}>
              {index > 0 ? " · " : null}
              <a className="font-medium text-cyan hover:underline" href={item.href}>
                {item.label}
              </a>
            </span>
          ))}
        </nav>

        <section id="circuito" className="space-y-3">
          <h2 className="text-lg font-medium tracking-tight text-ink">{page.circuitTitle}</h2>
          <ol className="space-y-4">
            {page.circuit.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-medium tabular-nums text-ink">
                  {index + 1}
                </span>
                <div className="min-w-0 space-y-2">
                  <p className="text-sm font-medium text-ink">{step.title}</p>
                  <div className="space-y-3 text-sm leading-relaxed text-navy">
                    <RichText text={step.body} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="csv" className="space-y-4">
          <h2 className="text-lg font-medium tracking-tight text-ink">{page.csvTitle}</h2>
          <p className="text-sm leading-relaxed text-navy">{page.csvLead}</p>
          <ol className="space-y-4">
            {page.csv.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-medium tabular-nums text-ink">
                  {index + 1}
                </span>
                <div className="min-w-0 space-y-2">
                  <p className="text-sm font-medium text-ink">{step.title}</p>
                  <div className="space-y-3 text-sm leading-relaxed text-navy">
                    <RichText text={step.body} />
                    {"shot" in step && step.shot ? <Shot {...step.shot} /> : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="extension" className="space-y-4">
          <h2 className="text-lg font-medium tracking-tight text-ink">{page.extTitle}</h2>
          {page.extLead.map((paragraph) => (
            <p key={paragraph} className="text-sm leading-relaxed text-navy">
              <RichText text={paragraph} />
            </p>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <a className={buttonClass("primary")} href={page.zip} download>
              {page.download}
            </a>
            <span className="text-sm text-muted">{page.version}</span>
          </div>
          <h3 className="pt-2 text-sm font-medium text-ink">{page.installTitle}</h3>
          <ol className="space-y-4">
            {page.install.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-medium tabular-nums text-ink">
                  {index + 1}
                </span>
                <div className="min-w-0 space-y-2">
                  <p className="text-sm font-medium text-ink">{step.title}</p>
                  <div className="space-y-3 text-sm leading-relaxed text-navy">
                    <RichText text={step.body} />
                    {"shot" in step && step.shot ? <Shot {...step.shot} /> : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">{page.videoTitle}</h3>
            <p className="text-sm leading-relaxed text-navy">{page.videoBody}</p>
            <video controls preload="metadata" className="w-full rounded-2xl border border-line bg-ink" src={page.videoSrc}>
              {page.videoFallback}
            </video>
          </div>
        </section>

        <section id="mail" className="space-y-3">
          <h2 className="text-lg font-medium tracking-tight text-ink">{page.mailTitle}</h2>
          <p className="text-sm leading-relaxed text-navy">{page.mailBody}</p>
          <p>
            <a className={buttonClass("ink")} href={MAIL}>
              {page.mailButton}
            </a>
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-navy">
            {page.mailItems.map((item) => (
              <li key={item}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <section id="problemas" className="space-y-3">
          <h2 className="text-lg font-medium tracking-tight text-ink">{page.problemsTitle}</h2>
          <ul className="space-y-3">
            {page.problems.map((item) => (
              <li key={item.title}>
                <details className="rounded-2xl border border-line bg-paper px-4 py-3">
                  <summary className="cursor-pointer list-none text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                    {item.title}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-navy">{item.body}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </div>
  );
}
