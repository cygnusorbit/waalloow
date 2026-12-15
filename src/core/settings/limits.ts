import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { SettingsError } from "./platform-settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type Limits = { signupPerEmailPerHour: number; signupPerIpPerHour: number; scanPerIpPerMinute: number; scanPerUserPerMinute: number };

/** What the platform used before this was a setting. */
export const DEFAULT_LIMITS: Limits = { signupPerEmailPerHour: 5, signupPerIpPerHour: 30, scanPerIpPerMinute: 10, scanPerUserPerMinute: 10 };

const LABELS: Record<keyof Limits, string> = {
  signupPerEmailPerHour: "Sign-up emails per address, per hour",
  signupPerIpPerHour: "Sign-up emails per IP address, per hour",
  scanPerIpPerMinute: "Website scans per IP address, per minute",
  scanPerUserPerMinute: "Website scans per person, per minute",
};

export const validateLimits = (raw: Record<keyof Limits, string>): Limits => {
  const out = {} as Limits;
  for (const k of Object.keys(DEFAULT_LIMITS) as (keyof Limits)[]) {
    const text = String(raw[k] ?? "").trim();
    const n = Number(text);
    if (!/^\d+$/.test(text) || n < 1 || n > 1000) throw new SettingsError(`${LABELS[k]} must be a whole number from 1 to 1000.`);
    out[k] = n;
  }
  return out;
};

export const getLimits = async (db: Db, tenantId: string, key: Buffer): Promise<Limits> => {
  const stored = (await getTenantConfig<Partial<Limits>>(db, tenantId, "limits", key)) ?? {};
  const out = { ...DEFAULT_LIMITS };
  for (const k of Object.keys(DEFAULT_LIMITS) as (keyof Limits)[]) {
    const n = stored[k];
    if (typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 1000) out[k] = n;
  }
  return out;
};

export const saveLimits = (db: Db, tenantId: string, limits: Limits, key: Buffer) => setTenantConfig(db, tenantId, "limits", limits, key);
