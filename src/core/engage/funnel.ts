import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class FunnelError extends Error {}

/** The four moments the Master can send a person onward from (plan 5: after opt-in, purchase, unsubscribe, limit reached). */
export const MOMENTS = {
  afterOptin: "After the marketing opt-in is confirmed",
  afterPurchase: "After a purchase",
  afterUnsubscribe: "After unsubscribe",
  limitReached: "When the daily limit is reached",
} as const;
export type Moment = keyof typeof MOMENTS;
export const MOMENT_KEYS = Object.keys(MOMENTS) as Moment[];
export type Funnel = Record<Moment, string>;
const EMPTY: Funnel = { afterOptin: "", afterPurchase: "", afterUnsubscribe: "", limitReached: "" };
const NAMESPACE = "funnel";
const KEY = Buffer.alloc(32); // plain namespace: nothing secret is stored

export const validateTarget = (raw: string, label: string): string => {
  const v = raw.trim();
  if (!v) return "";
  if (v.length > 500 || /\s/.test(v)) throw new FunnelError(`${label}: the address cannot contain spaces and can be up to 500 characters.`);
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  if (v.startsWith("https://")) return v;
  throw new FunnelError(`${label}: use an address that starts with https:// or with / for a page on this site.`);
};

export const getFunnel = async (db: Db, tenantId: string): Promise<Funnel> => ({ ...EMPTY, ...((await getTenantConfig<Partial<Funnel>>(db, tenantId, NAMESPACE, KEY)) ?? {}) });

export const saveFunnel = async (db: Db, tenantId: string, input: Record<Moment, string>): Promise<Funnel> => {
  const clean = Object.fromEntries(MOMENT_KEYS.map((m) => [m, validateTarget(input[m] ?? "", MOMENTS[m])])) as Funnel;
  await setTenantConfig(db, tenantId, NAMESPACE, clean, KEY);
  return clean;
};

/** Where to send the person at this moment, or null to keep the built-in behaviour. */
export const funnelTarget = async (db: Db, tenantId: string, moment: Moment): Promise<string | null> => (await getFunnel(db, tenantId))[moment] || null;

/** A site path becomes a full address on `base`; an https address stays as it is. */
export const absoluteTarget = (target: string, base: string): string => (target.startsWith("/") ? `${base.replace(/\/$/, "")}${target}` : target);
