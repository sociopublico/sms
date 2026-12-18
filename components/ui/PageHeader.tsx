import type { ReactNode } from "react";

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  titleClassName = "",
}: {
  kicker?: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  titleClassName?: string;
}) {
  return (
    <div className="ui-page-header">
      <div className="min-w-0">
        {kicker ? <div className="tipo-etiqueta mb-1 text-[var(--texto-secundario)]">{kicker}</div> : null}
        <h1 className={`ui-page-header-title ${titleClassName}`.trim()}>{title}</h1>
        {description ? <div className="ui-page-header-description">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
