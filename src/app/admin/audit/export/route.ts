import { and, asc, eq, gte, lte } from "drizzle-orm";
import { headers } from "next/headers";
import { getAuth } from "@/core/auth";
import { isMaster } from "@/core/auth/master";
import { writeAudit } from "@/core/audit/log";
import { auditToCsv, parseExportDay } from "@/core/audit/audit-export";
import { getDb } from "@/core/db/client";
import { auditLog, tenants } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { getPlatformTenantId } from "@/core/tenancy/platform";

const UUID = /^[0-9a-f-]{36}$/i;

/** Master only. ?tenant= a tenant id (default: the platform), ?from= and ?to= days like 2026-12-31. Oldest first, up to 100000 rows. The export is itself logged. */
export async function GET(request: Request) {
  const session = await getAuth().api.getSession({ headers: await headers() });
  const db = getDb();
  if (!session || !(await isMaster(db, session.user.id))) return new Response("Not found", { status: 404 });
  const platformId = await getPlatformTenantId(db);
  if (!platformId) return new Response("Not found", { status: 404 });
  const ask = new URL(request.url).searchParams;
  const tenantId = ask.get("tenant") || platformId;
  if (!UUID.test(tenantId)) return new Response("Not found", { status: 404 });
  const [t] = await db.select({ id: tenants.id, name: tenants.name }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!t) return new Response("Not found", { status: 404 });
  const from = parseExportDay(ask.get("from"));
  const to = parseExportDay(ask.get("to"), true);
  if (from === "bad" || to === "bad") return new Response("Dates are written like 2026-12-31.", { status: 400 });
  const where = and(from ? gte(auditLog.createdAt, from) : undefined, to ? lte(auditLog.createdAt, to) : undefined);
  const rows = await scoped(db, { tenantId }).select(auditLog, where).orderBy(asc(auditLog.createdAt)).limit(100_000);
  await writeAudit(db, platformId, { actorId: session.user.id, action: "audit.export", target: tenantId, detail: { rows: rows.length, from: ask.get("from"), to: ask.get("to") } });
  const name = `audit-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "log"}.csv`;
  return new Response(auditToCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
