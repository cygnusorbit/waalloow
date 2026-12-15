import { and, eq, isNotNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantDomains, tenants } from "../db/schema.ts";

export type ResolvedTenant = { id: string; type: "platform" | "direct" | "enterprise" | "white_label"; name: string; parentId: string | null };

/** Lower-case, drop port and trailing dot, so "App.Example.com:3000" and "app.example.com" match. */
export const normalizeHost = (raw: string | null | undefined): string => {
  if (!raw) return "";
  const first = raw.split(",")[0] ?? "";
  return first.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
};

/**
 * Map a request host to a tenant.
 * Custom domains must be verified. Hosts listed in `platformHosts` (local dev, the main domain)
 * resolve to the platform tenant. Suspended or terminated tenants never resolve.
 */
export const resolveTenantByHost = async (
  db: MySql2Database<Record<string, unknown>>,
  rawHost: string | null | undefined,
  platformHosts: string[] = [],
): Promise<ResolvedTenant | null> => {
  const host = normalizeHost(rawHost);
  if (!host) return null;

  const wantsPlatform = platformHosts.map(normalizeHost).includes(host);

  if (wantsPlatform) {
    const [platform] = await db
      .select({ id: tenants.id, type: tenants.type, name: tenants.name, parentId: tenants.parentId })
      .from(tenants)
      .where(and(eq(tenants.type, "platform"), eq(tenants.status, "active")))
      .limit(1);
    return platform ?? null;
  }

  const [row] = await db
    .select({ id: tenants.id, type: tenants.type, name: tenants.name, parentId: tenants.parentId })
    .from(tenantDomains)
    .innerJoin(tenants, eq(tenants.id, tenantDomains.tenantId))
    .where(and(eq(tenantDomains.host, host), isNotNull(tenantDomains.verifiedAt), eq(tenants.status, "active")))
    .limit(1);
  return row ?? null;
};
