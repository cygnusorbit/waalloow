/** Shared helpers for talking to AI vendors over HTTPS. Keys are only ever put in a request header, never in a message or a log. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A vendor refused or failed a request. The message is safe to log: it never holds a key. */
export class AiVendorError extends Error {}

/** Short, one-line text from a vendor's error body (JSON with error.message or detail, or plain text). */
export const vendorMessage = async (res: Response): Promise<string> => {
  const raw = (await res.text().catch(() => "")).slice(0, 2000);
  try {
    const j = JSON.parse(raw) as { error?: { message?: string } | string; detail?: unknown; message?: string };
    const m = typeof j.error === "string" ? j.error : j.error?.message ?? (typeof j.detail === "string" ? j.detail : undefined) ?? j.message;
    if (m) return String(m).replace(/\s+/g, " ").slice(0, 200);
  } catch {
    /* not JSON */
  }
  return raw.replace(/\s+/g, " ").trim().slice(0, 200) || "no details";
};

export const asHttps = (url: string, what: string): URL => {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new AiVendorError(`${what} is not a valid address.`);
  }
  if (u.protocol !== "https:") throw new AiVendorError(`${what} must use https.`);
  return u;
};
