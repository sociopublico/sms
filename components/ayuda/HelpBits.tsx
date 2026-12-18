import type { ReactNode } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";

export function HelpArticle({
  kicker,
  title,
  lede,
  children,
}: {
  kicker?: string;
  title: string;
  lede: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="min-w-0 max-w-3xl space-y-8">
      <PageHeader kicker={kicker} title={title} description={lede} />
      {children}
    </article>
  );
}

export function HelpSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="tipo-subtitulo text-[var(--texto)]">{title}</h2>
      <div className="tipo-parrafo space-y-3 text-[var(--texto)]">{children}</div>
    </section>
  );
}

export function HelpSteps({ steps }: { steps: { title: string; body: ReactNode }[] }) {
  return (
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3">
          <span className="tipo-dato mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center bg-[var(--fondo-alt)] text-[var(--texto)]">
            {index + 1}
          </span>
          <div className="min-w-0 space-y-1">
            <p className="tipo-ui-fuerte text-[var(--texto)]">{step.title}</p>
            <div className="tipo-parrafo text-[var(--texto)]">{step.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function HelpProblems({
  title,
  items,
}: {
  title: string;
  items: { title: string; body: ReactNode }[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="tipo-subtitulo text-[var(--texto)]">{title}</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.title}>
            <details className="sms-panel px-4 py-3">
              <summary className="tipo-ui-fuerte cursor-pointer list-none text-[var(--texto)] [&::-webkit-details-marker]:hidden">
                {item.title}
              </summary>
              <div className="tipo-parrafo mt-2 text-[var(--texto)]">{item.body}</div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HelpSeeAlso({
  label,
  links,
}: {
  label: string;
  links: { href: string; label: string }[];
}) {
  return (
    <p className="tipo-parrafo text-[var(--texto)]">
      {label}:{" "}
      {links.map((link, index) => (
        <span key={link.href}>
          {index > 0 ? " · " : null}
          <HelpLink href={link.href}>{link.label}</HelpLink>
        </span>
      ))}
    </p>
  );
}

export function HelpLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="ui-text-link">
      {children}
    </Link>
  );
}
