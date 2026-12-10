export type ActionError = { error: string };

export function isActionError(value: unknown): value is ActionError {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.keys(value).length === 1 &&
    "error" in value &&
    typeof (value as { error: unknown }).error === "string"
  );
}

export function isNextRedirect(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

/** Tira en el cliente, así el mensaje real llega a la UI. */
export async function callAction<T>(value: Promise<T | ActionError>): Promise<T> {
  const result = await value;
  if (isActionError(result)) throw new Error(result.error);
  return result;
}
