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
      <h2 className="text-lg font-medium tracking-tight text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-navy">{children}</div>
    </section>
  );
}

export function HelpSteps({ steps }: { steps: { title: string; body: ReactNode }[] }) {
  return (
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-medium tabular-nums text-ink">
            {index + 1}
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium text-ink">{step.title}</p>
            <div className="text-sm leading-relaxed text-navy">{step.body}</div>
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
      <h2 className="text-lg font-medium tracking-tight text-ink">{title}</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.title}>
            <details className="rounded-2xl border border-line bg-paper px-4 py-3">
              <summary className="cursor-pointer list-none text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                {item.title}
              </summary>
              <div className="mt-2 text-sm leading-relaxed text-navy">{item.body}</div>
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
    <p className="text-sm text-navy">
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
    <Link href={href} className="font-medium text-cyan hover:underline">
      {children}
    </Link>
  );
}
