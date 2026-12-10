import { err } from "@/lib/i18n/server";
const DOMAIN = "@sociopublico.com";

export async function toSocioEmail(raw: string) {
  let local = raw.trim().toLowerCase();
  if (local.endsWith(DOMAIN)) local = local.slice(0, -DOMAIN.length);
  if (!local) throw new Error(await err("mailRequired"));
  if (local.includes("@")) throw new Error(await err("mailLocalOnly"));
  if (!/^[a-z0-9._+-]+$/.test(local)) throw new Error(await err("mailInvalid"));
  return `${local}${DOMAIN}`;
}

export function socioLocalPart(email: string) {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith(DOMAIN) ? normalized.slice(0, -DOMAIN.length) : normalized;
}
