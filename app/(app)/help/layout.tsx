import type { Metadata } from "next";
import { HelpNav } from "@/components/ayuda/HelpNav";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.helpTitle };
}

export default function AyudaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <HelpNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
