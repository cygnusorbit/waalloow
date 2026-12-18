/**
 * Entitlement chain: platform catalogue -> parent tenant ceiling -> tenant plan -> per-tenant module switches.
 * Kept pure so the whole chain is unit-testable without a database.
 */
export type Entitlements = Map<string, number | null>;

export type EntitlementInput = {
  tenantStatus: "active" | "suspended" | "terminated";
  /** Plan entitlements of the tenant's current (active or trialing) subscription; empty if none. */
  planEntitlements: { key: string; limitValue: number | null }[];
  /** Explicit per-tenant module switches. A missing module follows the plan. */
  moduleSwitches: { moduleKey: string; enabled: boolean }[];
  /** For tenants under a white-label or enterprise parent: the modules the parent itself has. Omit for no ceiling. */
  parentModuleKeys?: string[];
  /** Modules the platform offers at all. Anything else is never granted. */
  platformModuleKeys: string[];
  /** Custom limits from the tenant's contract (a number, or null for unlimited). They replace the plan's limit for that key. */
  limitOverrides?: Record<string, number | null>;
};

const moduleOf = (key: string): string => key.split(".")[0] ?? key;

export const resolveEntitlements = (input: EntitlementInput): Entitlements => {
  const result: Entitlements = new Map();
  if (input.tenantStatus !== "active") return result;

  const platform = new Set(input.platformModuleKeys);
  const parent = input.parentModuleKeys ? new Set(input.parentModuleKeys) : null;
  const allowedByCeiling = (module: string) => platform.has(module) && (!parent || parent.has(module));

  for (const e of input.planEntitlements) {
    if (allowedByCeiling(moduleOf(e.key))) result.set(e.key, e.limitValue);
  }

  for (const [key, limit] of Object.entries(input.limitOverrides ?? {})) {
    if (allowedByCeiling(moduleOf(key))) result.set(key, limit);
  }

  for (const sw of input.moduleSwitches) {
    if (!allowedByCeiling(sw.moduleKey)) continue;
    if (sw.enabled) {
      if (!result.has(sw.moduleKey)) result.set(sw.moduleKey, null);
    } else {
      for (const key of [...result.keys()]) if (moduleOf(key) === sw.moduleKey) result.delete(key);
    }
  }
  return result;
};

/** "bs.video_export" is allowed by that exact key or by the whole module key "bs". */
export const can = (ent: Entitlements, key: string): boolean => ent.has(key) || ent.has(moduleOf(key));

/** The limit for a key (feature key first, then the module), or null for "no limit"; undefined when not entitled. */
export const limitFor = (ent: Entitlements, key: string): number | null | undefined => {
  if (ent.has(key)) return ent.get(key);
  const mod = moduleOf(key);
  return ent.has(mod) ? ent.get(mod) : undefined;
};

/** A plan item can end a set number of days after purchase (durationDays). Returns the rows still running. With no purchase date nothing is cut off. */
export const stillRunning = <T extends { durationDays?: number | null }>(rows: T[], startedAt: Date | null, now: Date): T[] =>
  rows.filter((r) => r.durationDays == null || !startedAt || now.getTime() < startedAt.getTime() + r.durationDays * 86_400_000);
