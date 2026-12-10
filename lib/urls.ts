import { err } from "@/lib/i18n/server";

export async function parseOptionalHttpUrl(
  raw: string,
  field: "proposalLink" | "folderLink" | "deliverableLink",
): Promise<string | null> {
  const value = raw.trim();
  if (!value) return null;
  const fieldLabel = await err(field);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(await err("urlInvalid", { field: fieldLabel }));
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(await err("urlProtocol", { field: fieldLabel }));
  }
  return url.toString();
}
