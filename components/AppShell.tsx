"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import {
  GROUP_ICONS,
  ITEM_ICONS,
  IconCollapse,
  IconExpand,
  IconLogout,
} from "@/components/NavIcons";
import { AngleIcon } from "@/components/ui/AngleIcon";
import { useI18n } from "@/lib/i18n/provider";
import type { Dictionary } from "@/lib/i18n/types";

type NavItem = { href: string; label: string };
type NavGroup = { id: keyof typeof GROUP_ICONS; label: string; items: NavItem[] };

const COLLAPSE_KEY = "sms.nav.collapsed";
const COMPACT_QUERY = "(max-width: 720px)";

function buildNav({
  canCreateProjects,
  canSeePeople,
  isAdmin,
  t,
}: {
  canCreateProjects: boolean;
  canSeePeople: boolean;
  isAdmin: boolean;
  t: Dictionary;
}): NavGroup[] {
  const proyectos: NavItem[] = [
    { href: "/timeline", label: t.nav.timeline },
    { href: "/projects", label: t.nav.projectList },
    { href: "/deliverables", label: t.nav.deliverables },
  ];
  if (canCreateProjects) proyectos.push({ href: "/projects/new", label: t.nav.newProject });

  const groups: NavGroup[] = [{ id: "proyectos", label: t.nav.projects, items: proyectos }];

  if (canSeePeople) {
    groups.push({
      id: "personas",
      label: t.nav.people,
      items: [
        { href: "/hours", label: t.nav.hoursTable },
        { href: "/hours/sync", label: t.nav.hoursSync },
        { href: "/people", label: t.nav.peopleList },
        { href: "/workload", label: t.nav.workload },
        { href: "/tasks", label: t.nav.tasks },
        { href: "/roles", label: t.nav.roles },
      ],
    });
  }

  if (isAdmin) {
    groups.push({
      id: "admin",
      label: t.nav.admin,
      items: [
        { href: "/users", label: t.nav.users },
        { href: "/log", label: t.nav.logs },
      ],
    });
  }

  groups.push({
    id: "ayuda",
    label: t.nav.help,
    items: [{ href: "/help", label: t.nav.help }],
  });

  return groups;
}

function pathActive(pathname: string, href: string) {
  if (href === "/projects") {
    return pathname === "/projects" || (pathname.startsWith("/projects/") && pathname !== "/projects/new");
  }
  if (href === "/help") return pathname === "/help" || pathname.startsWith("/help/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function groupActive(pathname: string, items: NavItem[]) {
  return items.some((item) => pathActive(pathname, item.href));
}

function subscribeCollapsed(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("sms-nav-collapsed", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("sms-nav-collapsed", onStoreChange);
  };
}

function getCollapsed() {
  return window.localStorage.getItem(COLLAPSE_KEY) === "1";
}

function getCollapsedServer() {
  return false;
}

function setCollapsed(next: boolean) {
  window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
  window.dispatchEvent(new Event("sms-nav-collapsed"));
}

function subscribeCompact(onStoreChange: () => void) {
  const media = window.matchMedia(COMPACT_QUERY);
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function getCompact() {
  return window.matchMedia(COMPACT_QUERY).matches;
}

function getCompactServer() {
  return false;
}

function ItemLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = pathActive(pathname, item.href);
  const Icon = ITEM_ICONS[item.href];

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={`sms-nav-item ${active ? "sms-nav-item-current" : ""}`}
    >
      {Icon ? <Icon /> : null}
      <span className={collapsed ? "sr-only" : undefined}>{item.label}</span>
    </Link>
  );
}

function NavGroupBlock({
  group,
  collapsed,
  open,
  onToggle,
  onNavigate,
}: {
  group: NavGroup;
  collapsed: boolean;
  open: boolean;
  onToggle: (nextOpen: boolean) => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const menuId = useId();
  const active = groupActive(pathname, group.items);
  const GroupIcon = GROUP_ICONS[group.id];

  if (collapsed) {
    return (
      <div className="sms-nav-group">
        <button
          type="button"
          className={`sms-nav-group-btn ${active ? "sms-nav-group-on" : "sms-nav-group-off"}`}
          aria-label={group.label}
          title={group.label}
          aria-haspopup="true"
          aria-controls={menuId}
        >
          <GroupIcon />
        </button>
        <div id={menuId} className="sms-nav-flyout" role="group" aria-label={group.label}>
          <p className="tipo-etiqueta px-3 py-2 text-[var(--texto-secundario)]">{group.label}</p>
          {group.items.map((item) => (
            <ItemLink key={item.href} item={item} collapsed={false} onNavigate={onNavigate} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <details
      className="sms-nav-group"
      name="sms-nav-section"
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className={`sms-nav-group-label ${active ? "sms-nav-group-label-current" : ""}`}>
        <GroupIcon />
        <span className="tipo-etiqueta">{group.label}</span>
        <AngleIcon direction={open ? "up" : "down"} className="sms-nav-group-chevron" />
      </summary>
      <div className="flex flex-col gap-0.5">
        {group.items.map((item) => (
          <ItemLink key={item.href} item={item} collapsed={false} onNavigate={onNavigate} />
        ))}
      </div>
    </details>
  );
}

export function AppShell({
  displayName,
  canCreateProjects,
  canSeePeople,
  isAdmin,
  homeHref,
  children,
}: {
  displayName: string;
  canCreateProjects: boolean;
  canSeePeople: boolean;
  isAdmin: boolean;
  homeHref: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const collapsed = useSyncExternalStore(subscribeCollapsed, getCollapsed, getCollapsedServer);
  const compact = useSyncExternalStore(subscribeCompact, getCompact, getCompactServer);
  const [mobileOpenPref, setMobileOpen] = useState(false);
  const mobileOpen = compact && mobileOpenPref;
  const nav = buildNav({ canCreateProjects, canSeePeople, isAdmin, t });
  const activeGroupId = nav.find((group) => groupActive(pathname, group.items))?.id ?? nav[0]?.id ?? null;
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroupId);
  const [pathSeen, setPathSeen] = useState(pathname);
  if (pathname !== pathSeen) {
    setPathSeen(pathname);
    setOpenGroup(activeGroupId);
  }
  const mainRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const railCollapsed = collapsed && !compact;

  useEffect(() => {
    if (Object.hasOwn(HTMLDetailsElement.prototype, "name")) return;
    function onToggle(event: Event) {
      const details = event.target;
      if (!(details instanceof HTMLDetailsElement) || !details.open) return;
      if (details.getAttribute("name") !== "sms-nav-section") return;
      for (const other of document.querySelectorAll<HTMLDetailsElement>('details[name="sms-nav-section"]')) {
        if (other !== details) other.open = false;
      }
    }
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, []);

  useEffect(() => {
    const main = mainRef.current;
    const bar = barRef.current;
    if (!compact || !mobileOpen) {
      if (main) main.inert = false;
      if (bar) bar.inert = false;
      return;
    }
    if (main) main.inert = true;
    if (bar) bar.inert = true;
    closeRef.current?.focus({ preventScroll: true });

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeMobile();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (main) main.inert = false;
      if (bar) bar.inert = false;
    };
  }, [compact, mobileOpen]);

  useEffect(() => {
    if (!compact || mobileOpen) return;
    if (document.activeElement === document.body) openRef.current?.focus({ preventScroll: true });
  }, [compact, mobileOpen]);

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  function closeMobile() {
    setMobileOpen(false);
    openRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="sms-shell bg-[var(--fondo)] text-[var(--texto)]">
      <header ref={barRef} className="sms-mobile-bar">
        <Link href={homeHref} className="flex min-w-0 items-center gap-2 text-[var(--texto)]">
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="truncate tipo-ui-fuerte">SMS</span>
        </Link>
        <button
          ref={openRef}
          type="button"
          className="sms-icon-btn"
          aria-label={mobileOpen ? t.common.closeMenu : t.common.openMenu}
          aria-expanded={mobileOpen}
          aria-controls="sms-nav"
          onClick={() => setMobileOpen((value) => !value)}
        >
          <span className="sms-burger" aria-hidden>
            <span />
            <span />
            <span />
          </span>
        </button>
      </header>

      {compact && mobileOpen ? (
        <button
          type="button"
          className="sms-nav-backdrop"
          aria-label={t.common.closeMenu}
          onClick={closeMobile}
        />
      ) : null}

      <aside
        id="sms-nav"
        className="sms-sidebar"
        data-collapsed={railCollapsed ? "true" : "false"}
        data-open={compact && mobileOpen ? "true" : "false"}
        role={compact ? "dialog" : undefined}
        aria-modal={compact && mobileOpen ? true : undefined}
        aria-label={compact ? t.common.navMobile : undefined}
        inert={compact && !mobileOpen ? true : undefined}
      >
        <div className="sms-sidebar-brand">
          <Link href={homeHref} className="flex min-w-0 items-center gap-2 text-[var(--texto)]" onClick={compact ? closeMobile : undefined}>
            <BrandMark className="h-8 w-8 shrink-0" />
            {railCollapsed ? (
              <span className="sr-only">Socio Management System</span>
            ) : (
              <span className="sms-brand-name">
                Socio
                <br />
                Management
                <br />
                System
              </span>
            )}
          </Link>
          {compact ? (
            <button
              ref={closeRef}
              type="button"
              className="sms-icon-btn"
              aria-label={t.common.closeMenu}
              onClick={closeMobile}
            >
              ×
            </button>
          ) : null}
        </div>

        {compact ? null : (
          <button
            type="button"
            className="sms-nav-toggle"
            aria-label={railCollapsed ? t.common.expandNav : t.common.collapseNav}
            aria-pressed={railCollapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {railCollapsed ? <IconExpand /> : <IconCollapse />}
          </button>
        )}

        <nav className="sms-sidebar-nav" aria-label={t.common.navPrimary}>
          {nav.map((group) => (
            <NavGroupBlock
              key={group.id}
              group={group}
              collapsed={railCollapsed}
              open={openGroup === group.id}
              onToggle={(nextOpen) => {
                setOpenGroup((current) => {
                  if (nextOpen) return group.id;
                  if (current === group.id) return null;
                  return current;
                });
              }}
              onNavigate={compact ? closeMobile : undefined}
            />
          ))}
        </nav>

        <div className="sms-sidebar-foot">
          {railCollapsed ? (
            <span className="sr-only">{displayName}</span>
          ) : (
            <p className="truncate text-[var(--texto-secundario)]">{displayName}</p>
          )}
          <LocaleSwitch stacked={railCollapsed} />
          <button
            type="button"
            onClick={logout}
            className={`sms-nav-item ${railCollapsed ? "justify-center" : ""}`}
            aria-label={t.common.logout}
            title={railCollapsed ? t.common.logout : undefined}
          >
            <IconLogout />
            {railCollapsed ? <span className="sr-only">{t.common.logout}</span> : t.common.logout}
          </button>
        </div>
      </aside>

      <main ref={mainRef} className="sms-app-main">
        {children}
      </main>
    </div>
  );
}
