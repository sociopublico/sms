import type { ReactNode } from "react";

type IconProps = { className?: string };

function Svg({ className = "", children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      className={`h-5 w-5 shrink-0 ${className}`.trim()}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function IconFolder({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M3.75 7.5h5.1l1.4 1.75H20.25v9.5H3.75z" />
      <path d="M3.75 7.5V6.25A1.5 1.5 0 0 1 5.25 4.75h3.2L10 6.5" />
    </Svg>
  );
}

export function IconPeople({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="9" cy="8" r="2.25" />
      <path d="M4.75 17.25c.4-2.4 2.15-3.75 4.25-3.75s3.85 1.35 4.25 3.75" />
      <circle cx="16.25" cy="8.75" r="1.85" />
      <path d="M15.1 13.6c1.7.2 3.05 1.35 3.4 3.15" />
    </Svg>
  );
}

export function IconShield({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 3.75 19 6.5v5.1c0 4.05-2.7 6.85-7 8.15-4.3-1.3-7-4.1-7-8.15V6.5z" />
    </Svg>
  );
}

export function IconInfo({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </Svg>
  );
}

export function IconTimeline({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4.5 7.5h15" />
      <path d="M4.5 12h15" />
      <path d="M4.5 16.5h10" />
      <circle cx="8" cy="7.5" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="16.5" r="1.15" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function IconList({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M8.5 7.5h11" />
      <path d="M8.5 12h11" />
      <path d="M8.5 16.5h11" />
      <path d="M4.75 7.5h.01" />
      <path d="M4.75 12h.01" />
      <path d="M4.75 16.5h.01" />
    </Svg>
  );
}

export function IconDeliverables({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M7 4.75h7.5L19 9.25v10H7z" />
      <path d="M14.5 4.75V9.25H19" />
      <path d="M9.5 13h7" />
      <path d="M9.5 16h5" />
    </Svg>
  );
}

export function IconPlus({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M12 6.5v11" />
      <path d="M6.5 12h11" />
    </Svg>
  );
}

export function IconHours({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.75V12l3 2" />
    </Svg>
  );
}

export function IconSync({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M19.25 12a7.25 7.25 0 0 1-12.4 5.1" />
      <path d="M4.75 12a7.25 7.25 0 0 1 12.4-5.1" />
      <path d="M16.5 4.5v3.4h3.4" />
      <path d="M7.5 19.5v-3.4H4.1" />
    </Svg>
  );
}

export function IconWorkload({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5 18.5V11" />
      <path d="M10 18.5V7.5" />
      <path d="M15 18.5v-5" />
      <path d="M20 18.5V9.5" />
    </Svg>
  );
}

export function IconTasks({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5 7.5h2.2l1.3 1.4 2.6-3.1" />
      <path d="M12.5 7.75H19" />
      <path d="M5 16.5h2.2l1.3 1.4 2.6-3.1" />
      <path d="M12.5 16.75H19" />
    </Svg>
  );
}

export function IconRoles({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="8" r="2.5" />
      <path d="M6.5 18.25c.55-2.7 2.55-4.25 5.5-4.25s4.95 1.55 5.5 4.25" />
    </Svg>
  );
}

export function IconUsers({ className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="8.25" r="2.4" />
      <path d="M6.75 18c.5-2.55 2.4-4 5.25-4s4.75 1.45 5.25 4" />
      <path d="M17.5 6.5h2.25" />
      <path d="M18.6 5.4v2.2" />
    </Svg>
  );
}

export function IconLog({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M7 4.75h10v14.5H7z" />
      <path d="M9.5 8.5h5" />
      <path d="M9.5 12h5" />
      <path d="M9.5 15.5h3.5" />
    </Svg>
  );
}

export function IconCollapse({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M14.5 6.5 9 12l5.5 5.5" />
    </Svg>
  );
}

export function IconExpand({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M9.5 6.5 15 12l-5.5 5.5" />
    </Svg>
  );
}

export function IconLogout({ className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M10 6.5H6.75v11H10" />
      <path d="M10.5 12H19" />
      <path d="M16.25 8.75 19.5 12l-3.25 3.25" />
    </Svg>
  );
}

export const GROUP_ICONS = {
  proyectos: IconFolder,
  personas: IconPeople,
  admin: IconShield,
  ayuda: IconInfo,
} as const;

export const ITEM_ICONS: Record<string, (props: IconProps) => ReactNode> = {
  "/timeline": IconTimeline,
  "/projects": IconList,
  "/deliverables": IconDeliverables,
  "/projects/new": IconPlus,
  "/hours": IconHours,
  "/hours/sync": IconSync,
  "/people": IconPeople,
  "/workload": IconWorkload,
  "/tasks": IconTasks,
  "/roles": IconRoles,
  "/users": IconUsers,
  "/log": IconLog,
  "/help": IconInfo,
};
