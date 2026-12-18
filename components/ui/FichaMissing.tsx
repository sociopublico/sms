import Link from "next/link";
import { HoverTip } from "@/components/ui/HoverTip";
import { fichaIncomplete, type FichaCompletenessInput } from "@/lib/ficha-completeness";
import { getI18n } from "@/lib/i18n/server";

export { fichaIncomplete, type FichaCompletenessInput };

export async function FichaIncomplete({ href }: { href?: string }) {
  const { t } = await getI18n();
  const mark = (
    <HoverTip content={t.projects.recordIncompletePill}>
      <span className="inline-flex h-5 w-5 items-center justify-center bg-[var(--feedback-error)] text-[12px] lowercase leading-none text-[var(--texto)]">
        i
      </span>
    </HoverTip>
  );
  if (!href) return mark;
  return (
    <Link href={href} className="inline-flex hover:opacity-80">
      {mark}
    </Link>
  );
}
