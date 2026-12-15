import { desc } from "drizzle-orm";
import { json, requireApiKey } from "@/core/apikeys/api";
import { getDb } from "@/core/db/client";
import { orders } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";

/** The newest 100 orders of the key's tenant. Read-only. */
export async function GET(req: Request) {
  const r = await requireApiKey(req, "read:orders");
  if ("response" in r) return r.response;
  const rows = await scoped(getDb(), { tenantId: r.caller.tenantId }).select(orders).orderBy(desc(orders.createdAt)).limit(100);
  return json({ data: rows.map((o) => ({ id: o.id, status: o.status, kind: o.kind, currency: o.currency, total: o.total, createdAt: o.createdAt })) });
}
