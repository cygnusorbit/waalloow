import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { handleInbound, MAX_BODY, SIGNATURE_HEADER, verifySignature } from "@/core/ghl/inbound";

/**
 * GoHighLevel calls this address (a workflow "Custom webhook" action, with the header x-waalloow-signature).
 * The body must be signed with the secret made on the GoHighLevel page. Without a valid signature nothing happens.
 */
export async function POST(req: Request) {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const raw = await req.text();
  if (raw.length > MAX_BODY) return Response.json({ error: "Too large" }, { status: 413 });
  if (!(await verifySignature(db, tenant.id, key, raw, req.headers.get(SIGNATURE_HEADER)))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const r = await handleInbound(db, tenant.id, body);
  return Response.json(r, { status: r.result === "invalid" ? 400 : 200 });
}
