import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { tenantModules } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { loadEntitlements } from "../entitlements/load.ts";
import { can } from "../entitlements/resolve.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type ModuleRow = { key: string; enabled: boolean; explicit: boolean };

/**
 * For one tenant: each module and whether it is on. "enabled" comes from the same entitlement chain the menus use
 * (module switch, plan, parent tenant), so this page can never disagree with what the tenant actually sees.
 */
export const listModuleStates = async (db: Db, tenantId: string, moduleKeys: string[]): Promise<ModuleRow[]> => {
  const ent = await loadEntitlements(db, tenantId, moduleKeys);
  const switches = await scoped(db, { tenantId }).select(tenantModules);
  return moduleKeys.map((key) => ({
    key,
    enabled: can(ent, key),
    explicit: switches.some((s) => s.moduleKey === key),
  }));
};

/** Turns a module on or off for a tenant (a row in tenant_modules). Never a branch on a plan name. */
export const setModuleSwitch = async (db: Db, tenantId: string, moduleKey: string, enabled: boolean): Promise<void> => {
  const s = scoped(db, { tenantId });
  const [row] = await s.select(tenantModules, eq(tenantModules.moduleKey, moduleKey));
  if (row) await s.update(tenantModules, { enabled }, eq(tenantModules.id, row.id));
  else await s.insert(tenantModules, { id: randomUUID(), moduleKey, enabled });
};
