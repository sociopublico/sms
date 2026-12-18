import { Chip, type ChipTone } from "@sociopublico/ui-interna";

const TONES: Record<string, ChipTone> = {
  en_curso: "ok",
  pausado: "muted",
  mantenimiento: "info",
  finalizado: "neutral",
  edita: "ok",
  lectura: "muted",
  admin: "neutral",
  pmom: "violet",
  pm: "ok",
  staff: "info",
  member: "muted",
  interno: "muted",
  cliente: "info",
};

export function Badge({
  status,
  children,
  className = "",
}: {
  status?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const tone = TONES[status ?? ""] ?? "neutral";
  const chip = <Chip tone={tone}>{children}</Chip>;
  if (!className) return chip;
  return <span className={className}>{chip}</span>;
}
