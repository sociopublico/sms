import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "admin" | "pmom" | "pm" | "staff" | "member";

export type SessionProfile = {
  id: string;
  email: string | null;
  appRole: AppRole;
  canEditProjects: boolean;
  canCreateProjects: boolean;
  canEditPeople: boolean;
  isAdmin: boolean;
};

export function homePathForRole(role: AppRole): string {
  switch (role) {
    case "staff":
      return "/deliverables";
    case "admin":
    case "pmom":
    case "pm":
    case "member":
      return "/timeline";
  }
}

export function canEditProjects(role: AppRole): boolean {
  return role === "admin" || role === "pmom" || role === "staff" || role === "pm";
}

export function canCreateProjects(role: AppRole): boolean {
  return role === "admin" || role === "pmom" || role === "staff";
}

export function canEditPeople(role: AppRole): boolean {
  return role === "admin" || role === "pmom" || role === "staff";
}

export async function getSessionProfile(): Promise<SessionProfile | null> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role")
    .eq("id", claims.sub)
    .maybeSingle();

  const appRole = (profile?.app_role as AppRole | undefined) ?? "member";
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    appRole,
    canEditProjects: canEditProjects(appRole),
    canCreateProjects: canCreateProjects(appRole),
    canEditPeople: canEditPeople(appRole),
    isAdmin: appRole === "admin",
  };
}

export async function requireSession() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  return profile;
}

export async function requireAdmin() {
  const profile = await requireSession();
  if (!profile.isAdmin) redirect(homePathForRole(profile.appRole));
  return profile;
}

export async function requirePeopleEditor() {
  const profile = await requireSession();
  if (!profile.canEditPeople) redirect(homePathForRole(profile.appRole));
  return profile;
}

export async function requireProjectCreator() {
  const profile = await requireSession();
  if (!profile.canCreateProjects) redirect(homePathForRole(profile.appRole));
  return profile;
}
