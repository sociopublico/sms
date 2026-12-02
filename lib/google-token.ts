import { requireSession } from "@/lib/auth";
import { refreshGoogleAccessToken } from "@/lib/drive";
import { createClient } from "@/lib/supabase/server";

/** Token de la cuenta de Google conectada en Sync de horas. Null si no hay conexión. */
export async function currentGoogleAccessToken() {
  const session = await requireSession();
  const supabase = await createClient();
  const { data: connection, error } = await supabase
    .from("drive_connections")
    .select("id, refresh_token, access_token, access_token_expires_at")
    .eq("provider", "google")
    .eq("connected_by", session.id)
    .maybeSingle();
  if (error || !connection?.refresh_token) return null;

  const stillValid =
    connection.access_token &&
    connection.access_token_expires_at &&
    new Date(connection.access_token_expires_at).getTime() > Date.now() + 60_000;
  if (stillValid && connection.access_token) return connection.access_token;

  const refreshed = await refreshGoogleAccessToken(connection.refresh_token);
  await supabase
    .from("drive_connections")
    .update({
      access_token: refreshed.accessToken,
      access_token_expires_at: refreshed.expiresAt.toISOString(),
    })
    .eq("id", connection.id);
  return refreshed.accessToken;
}
