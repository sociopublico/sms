import { RequiredMark } from "@/components/ui/RequiredMark";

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
    <label className={`ui-field ${className}`.trim()}>
      <span className="ui-field-label">
        {label}
        {required ? <RequiredMark /> : null}
      </span>
      {children}
    </label>
  );
}

export { RequiredMark };

export const fieldControlClass = "ui-control";
