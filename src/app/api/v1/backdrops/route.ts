import { desc } from "drizzle-orm";
import { json, requireApiKey } from "@/core/apikeys/api";
import { getDb } from "@/core/db/client";
import { bsProjects } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";

/** The newest 100 backdrops of the key's tenant. Read-only. */
export async function GET(req: Request) {
  const r = await requireApiKey(req, "read:backdrops");
  if ("response" in r) return r.response;
  const rows = await scoped(getDb(), { tenantId: r.caller.tenantId }).select(bsProjects).orderBy(desc(bsProjects.createdAt)).limit(100);
  return json({ data: rows.map((p) => ({ id: p.id, brandName: p.brandName, style: p.style, status: p.status, createdAt: p.createdAt })) });
}
