export function Field({
  label,
  children,
  className = "",
  required = false,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={`block text-sm text-navy ${className}`.trim()}>
      <span className="mb-1 block font-medium">
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      <span className="block w-full [&_input]:w-full [&_select]:w-full [&_textarea]:w-full">
        {children}
      </span>
    </label>
  );
}

export function RequiredMark() {
  return (
    <span className="text-[#e10600]" title="Requerido para la ficha completa">
      {" "}
      *
    </span>
  );
}

export const fieldControlClass =
  "rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-[#9a9a9a] focus:border-cyan scheme-light";
