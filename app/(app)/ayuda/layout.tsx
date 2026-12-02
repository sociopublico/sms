import type { Metadata } from "next";
import { HelpNav } from "@/components/ayuda/HelpNav";

export const metadata: Metadata = {
  title: "Ayuda · Socio Management System",
};

export default function AyudaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <HelpNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
