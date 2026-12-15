import { authenticateApiKey, type ApiCaller, type ApiScope } from "./apikeys.ts";
import { getDb } from "../db/client.ts";
import { hitRateLimit } from "../ratelimit/limit.ts";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Checks the key and its scope for one API request. Returns the caller, or the error response to send back. */
export const requireApiKey = async (req: Request, scope: ApiScope | null): Promise<{ caller: ApiCaller } | { response: Response }> => {
  const db = getDb();
  const caller = await authenticateApiKey(db, req.headers.get("authorization"));
  if (!caller) return { response: json({ error: "Missing or invalid API key." }, 401) };
  if (scope && !caller.scopes.includes(scope)) return { response: json({ error: `This key cannot ${scope}.` }, 403) };
  // 120 requests a minute per key, counted in the database.
  const limited = (await hitRateLimit(db, caller.tenantId, `api:${caller.keyId}`, 120, 60_000)).limited;
  if (limited) return { response: json({ error: "Too many requests. Try again in a minute." }, 429) };
  return { caller };
};

export { json };
