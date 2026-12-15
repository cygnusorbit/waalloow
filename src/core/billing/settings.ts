import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class BillingSettingsError extends Error {}

export type BillingSettings = { graceDays: number };
export const DEFAULT_GRACE_DAYS = 7;
export const MAX_GRACE_DAYS = 60;

/** Days a customer keeps their plan after a renewal payment fails. 0 means the plan stops at once. */
export const validateGraceDays = (text: string): number => {
  const t = text.trim();
  if (!/^\d{1,2}$/.test(t) || Number(t) > MAX_GRACE_DAYS) throw new BillingSettingsError(`The grace period is a whole number of days from 0 to ${MAX_GRACE_DAYS}.`);
  return Number(t);
};

export const getBillingSettings = async (db: Db, tenantId: string, key: Buffer): Promise<BillingSettings> => {
  const stored = await getTenantConfig<Partial<BillingSettings>>(db, tenantId, "billing", key);
  const g = stored?.graceDays;
  return { graceDays: typeof g === "number" && Number.isInteger(g) && g >= 0 && g <= MAX_GRACE_DAYS ? g : DEFAULT_GRACE_DAYS };
};

export const saveBillingSettings = (db: Db, tenantId: string, s: BillingSettings, key: Buffer) => setTenantConfig(db, tenantId, "billing", s, key);
