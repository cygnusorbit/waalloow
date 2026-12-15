import { json, requireApiKey } from "@/core/apikeys/api";

/** Who the key belongs to. Needs no scope: useful to test a key. */
export async function GET(req: Request) {
  const r = await requireApiKey(req, null);
  if ("response" in r) return r.response;
  return json({ key: r.caller.name, tenantId: r.caller.tenantId, scopes: r.caller.scopes });
}
