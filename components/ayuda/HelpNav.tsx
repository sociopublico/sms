"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";

function itemActive(pathname: string, href: string) {
  if (href === "/help") return pathname === "/help";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function HelpNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const groups = [
    {
      label: t.helpChrome.guides,
      items: [
        { href: "/help", label: t.helpChrome.how },
        { href: "/help/new-project", label: t.helpChrome.newProject },
        { href: "/help/new-project-hours", label: t.helpChrome.newHours },
        { href: "/help/csv-sync", label: t.helpChrome.csv },
        { href: "/report-hours", label: t.helpChrome.toggl },
      ],
    },
    {
      label: t.helpChrome.forWhom,
      items: [
        { href: "/help/ale", label: t.helpChrome.ale },
        { href: "/help/kike", label: t.helpChrome.kike },
        { href: "/help/pms", label: t.helpChrome.pms },
      ],
    },
  ];

  return (
    <nav aria-label={t.helpChrome.aria} className="lg:sticky lg:top-4 lg:w-56 lg:shrink-0">
      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="tipo-etiqueta mb-1 text-[var(--texto-secundario)]">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = itemActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`block px-2 py-1.5 ${
 active ? "sms-nav-current bg-[var(--fondo-alt)]" : "text-[var(--texto)] hover:bg-[var(--hover-fondo)]"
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
