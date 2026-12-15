import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { EMPTY_GHL, type GhlConfig } from "./client.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type GhlOverride = { useGlobal: boolean } & Partial<GhlConfig>;

export const getGlobalGhl = async (db: Db, tenantId: string, key: Buffer): Promise<GhlConfig> => ({
  ...EMPTY_GHL,
  ...((await getTenantConfig<Partial<GhlConfig>>(db, tenantId, "ghl", key)) ?? {}),
});

export const saveGlobalGhl = (db: Db, tenantId: string, cfg: GhlConfig, key: Buffer) => setTenantConfig(db, tenantId, "ghl", cfg, key);

export const getModuleOverride = (db: Db, tenantId: string, moduleKey: string, key: Buffer) =>
  getTenantConfig<GhlOverride>(db, tenantId, `ghl:${moduleKey}`, key);

export const saveModuleOverride = (db: Db, tenantId: string, moduleKey: string, o: GhlOverride, key: Buffer) =>
  setTenantConfig(db, tenantId, `ghl:${moduleKey}`, o, key);

/** A module may use the global settings or its own. Fields left empty in an override fall back to the global value. */
export const resolveGhl = async (db: Db, tenantId: string, moduleKey: string, key: Buffer): Promise<GhlConfig> => {
  const global = await getGlobalGhl(db, tenantId, key);
  const o = await getModuleOverride(db, tenantId, moduleKey, key);
  if (!o || o.useGlobal) return global;
  return {
    enabled: o.enabled ?? global.enabled,
    token: o.token || global.token,
    locationId: o.locationId || global.locationId,
    tags: o.tags?.length ? o.tags : global.tags,
    redirectUrl: o.redirectUrl ?? global.redirectUrl,
    pipelineId: o.pipelineId || global.pipelineId,
    signupStageId: o.signupStageId || global.signupStageId,
    purchaseStageId: o.purchaseStageId || global.purchaseStageId,
    fieldPlan: o.fieldPlan || global.fieldPlan,
    fieldCredits: o.fieldCredits || global.fieldCredits,
  };
};
