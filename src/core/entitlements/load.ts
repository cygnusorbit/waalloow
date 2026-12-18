import { and, desc, eq, inArray } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { planEntitlements, tenantContracts, tenantModules, tenants, tenantSubscriptions } from "../db/schema.ts";
import { resolveEntitlements, stillRunning, type Entitlements } from "./resolve.ts";

export const loadEntitlements = async (
  db: MySql2Database<Record<string, unknown>>,
  tenantId: string,
  platformModuleKeys: string[],
  now: Date = new Date(),
  depth = 0,
): Promise<Entitlements> => {
  // Parents are a short chain (platform > white label/enterprise > tenant). A longer one means bad data.
  if (depth > 5) throw new Error("Tenant parent chain is too deep or loops");
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!tenant) return new Map();

  const subs = await db
    .select()
    .from(tenantSubscriptions)
    .where(and(eq(tenantSubscriptions.tenantId, tenantId), inArray(tenantSubscriptions.status, ["active", "trialing"])))
    .orderBy(desc(tenantSubscriptions.createdAt));
  const live = subs.find((s) => !s.currentPeriodEnd || s.currentPeriodEnd.getTime() > now.getTime());

  const plan = live
    ? await db.select().from(planEntitlements).where(eq(planEntitlements.planId, live.planId))
    : [];
  const switches = await db.select().from(tenantModules).where(eq(tenantModules.tenantId, tenantId));

  const [contract] = await db.select({ limitOverrides: tenantContracts.limitOverrides }).from(tenantContracts).where(eq(tenantContracts.tenantId, tenantId)).limit(1);
  const raw = contract?.limitOverrides;
  const limitOverrides = raw && typeof raw === "object" ? Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([, v]) => v === null || typeof v === "number")) as Record<string, number | null> : undefined;

  let parentModuleKeys: string[] | undefined;
  if (tenant.parentId) {
    const parent = await loadEntitlements(db, tenant.parentId, platformModuleKeys, now, depth + 1);
    parentModuleKeys = [...new Set([...parent.keys()].map((k) => k.split(".")[0] ?? k))];
  }

  return resolveEntitlements({
    tenantStatus: tenant.status,
    planEntitlements: stillRunning(plan, live?.createdAt ?? null, now).map((p) => ({ key: p.key, limitValue: p.limitValue })),
    moduleSwitches: switches.map((s) => ({ moduleKey: s.moduleKey, enabled: s.enabled })),
    parentModuleKeys,
    platformModuleKeys,
    limitOverrides,
  });
};
