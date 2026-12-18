export function SectionHeading({
  title,
  count,
  hint,
}: {
  title: string;
  count?: number;
  hint?: string;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="tipo-subtitulo text-[var(--texto)]">{title}</h2>
        {typeof count === "number" ? <span className="tipo-dato text-[var(--texto-secundario)]">{count}</span> : null}
      </div>
      {hint ? <p className="mt-1 text-[var(--texto-secundario)]">{hint}</p> : null}
    </div>
  );
}
