export const ROLE_OPTIONS = ["pmom", "staff", "pm", "admin", "member"] as const;
export type RoleValue = (typeof ROLE_OPTIONS)[number];

export const ROLE_LABEL: Record<RoleValue, string> = {
  pmom: "PMom",
  staff: "Staff",
  pm: "PM",
  admin: "Admin",
  member: "Lector",
};
