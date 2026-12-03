"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    label: "Guías",
    items: [
      { href: "/ayuda", label: "Cómo funciona" },
      { href: "/ayuda/proyecto-nuevo", label: "Proyecto nuevo" },
      { href: "/ayuda/horas-proyecto-nuevo", label: "Horas de un proyecto nuevo" },
      { href: "/ayuda/sync-csv", label: "Sync de un CSV" },
      { href: "/reportar-horas", label: "Reportar horas en Toggl" },
    ],
  },
  {
    label: "Para cada quien",
    items: [
      { href: "/ayuda/ale", label: "Para Ale" },
      { href: "/ayuda/kike", label: "Para Kike" },
      { href: "/ayuda/pms", label: "Para las PMs" },
    ],
  },
];

function itemActive(pathname: string, href: string) {
  if (href === "/ayuda") return pathname === "/ayuda";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function HelpNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Ayuda" className="lg:sticky lg:top-24 lg:w-56 lg:shrink-0">
      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 text-xs font-medium tracking-wide text-muted uppercase">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = itemActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-lg px-2 py-1.5 text-sm ${
                        active ? "bg-paper font-medium text-cyan" : "text-navy hover:text-cyan"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
