import { fill } from "@/lib/i18n/fill";
import { getDictionary } from "@/lib/i18n/server";
import { isNextRedirect, type ActionError } from "@/lib/action-error";

export async function describeError(error: unknown): Promise<string> {
  const t = await getDictionary();
  if (typeof error === "string" && error.trim()) return error.trim();
  if (!error || typeof error !== "object") return t.common.unknownError;
  const record = error as {
    message?: unknown;
    code?: unknown;
    details?: unknown;
    hint?: unknown;
  };
  const message =
    typeof record.message === "string" && record.message.trim()
      ? record.message.trim()
      : t.common.unknownError;
  const parts = [message];
  // P0001 y el resto de SQLSTATE no le dicen nada a quien usa la app.
  if (
    typeof record.code === "string" &&
    record.code &&
    !/^[0-9A-Z]{5}$/.test(record.code) &&
    !message.includes(record.code)
  ) {
    parts.push(fill(t.common.code, { code: record.code }));
  }
  if (typeof record.details === "string" && record.details.trim()) parts.push(record.details.trim());
  if (typeof record.hint === "string" && record.hint.trim()) parts.push(record.hint.trim());
  return parts.join(" — ");
}

/** Devuelve el error como dato. En producción Next oculta el mensaje si la action lo tira. */
export async function exposeAction<T>(fn: () => Promise<T>): Promise<T | ActionError> {
  try {
    return await fn();
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: await describeError(error) };
  }
}
