import type { MySql2Database } from "drizzle-orm/mysql2";
import { parseMoneyInput } from "../ai/usage.ts";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { decimalsFor } from "../plans/price.ts";
import { CREDIT_ACTIONS, type CreditAction } from "./credit-costs.ts";
import type { CreditBundle } from "./credit-packs.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class PricingError extends Error {}

/**
 * What the Master sets for pricing, besides the credit cost of each action:
 * `vendorCosts` is what each use costs us (minor units of the General currency; missing or 0 means not known yet),
 * `targetMarginPct` is the margin the Master wants to keep, and `off` lists the tools that are switched off.
 */
export type PricingSettings = { vendorCosts: Record<string, number>; targetMarginPct: number; off: string[] };

/** Starting value only. The Master changes it on the Credits page. */
export const DEFAULT_TARGET_MARGIN_PCT = 50;
const MAX_MARGIN_PCT = 95;
const NAMESPACE = "pricing";

/** A tool the Master can switch off. BackScreen loop videos have their own limits and are not listed. */
export const canSwitch = (a: CreditAction): boolean => a.module === "CreativeStudio";

const known = new Set(CREDIT_ACTIONS.map((a) => a.key));
const isMinor = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 100_000_000;

export const getPricing = async (db: Db, tenantId: string, key: Buffer): Promise<PricingSettings> => {
  const v = await getTenantConfig<Partial<PricingSettings>>(db, tenantId, NAMESPACE, key);
  const vendorCosts: Record<string, number> = {};
  for (const [k, n] of Object.entries(v?.vendorCosts ?? {})) if (known.has(k) && isMinor(n) && n > 0) vendorCosts[k] = n;
  const m = v?.targetMarginPct;
  return {
    vendorCosts,
    targetMarginPct: typeof m === "number" && Number.isInteger(m) && m >= 0 && m <= MAX_MARGIN_PCT ? m : DEFAULT_TARGET_MARGIN_PCT,
    off: Array.isArray(v?.off) ? v.off.filter((k): k is string => typeof k === "string" && known.has(k)) : [],
  };
};

export const savePricing = (db: Db, tenantId: string, s: PricingSettings, key: Buffer) => setTenantConfig(db, tenantId, NAMESPACE, s, key);

/** Checks the pricing part of the form. `on` holds the action keys whose switch was left on. */
export const validatePricing = (raw: { vendor: Record<string, string>; margin: string; on: readonly string[] }, currency: string): PricingSettings => {
  const d = decimalsFor(currency);
  const vendorCosts: Record<string, number> = {};
  for (const a of CREDIT_ACTIONS) {
    let n: number;
    try {
      n = parseMoneyInput(raw.vendor[a.key] ?? "", d, `${a.module}: ${a.label}, what we pay`);
    } catch (e) {
      throw new PricingError(e instanceof Error ? e.message : "Invalid amount.");
    }
    if (n > 0) vendorCosts[a.key] = n;
  }
  const text = raw.margin.trim();
  if (!/^\d{1,2}$/.test(text) || Number(text) > MAX_MARGIN_PCT) throw new PricingError(`Target margin must be a whole number from 0 to ${MAX_MARGIN_PCT}.`);
  return { vendorCosts, targetMarginPct: Number(text), off: CREDIT_ACTIONS.filter((a) => canSwitch(a) && !raw.on.includes(a.key)).map((a) => a.key) };
};

/** True unless the Master switched this action off. */
export const isActionOn = async (db: Db, tenantId: string, key: Buffer, actionKey: string): Promise<boolean> => !(await getPricing(db, tenantId, key)).off.includes(actionKey);

/** Cheapest credit pack, in minor units per credit: the worst case for what one credit earns. */
export const creditValue = (bundles: readonly CreditBundle[]): number => (bundles.length === 0 ? 0 : Math.min(...bundles.map((b) => b.amount / b.credits)));

export type Margin =
  | { status: "unknown" }
  | { status: "loss" | "low" | "ok"; revenue: number; marginPct: number; minCredits: number };

/** What one use earns against what it costs us, and the fewest whole credits that reach the target margin. */
export const analyseMargin = (args: { credits: number; vendorCost: number; valuePerCredit: number; targetPct: number }): Margin => {
  const { credits, vendorCost, valuePerCredit, targetPct } = args;
  if (vendorCost <= 0 || valuePerCredit <= 0) return { status: "unknown" };
  const revenue = credits * valuePerCredit;
  const marginPct = ((revenue - vendorCost) / revenue) * 100;
  const minCredits = Math.max(1, Math.ceil(vendorCost / (valuePerCredit * (1 - targetPct / 100)) - 1e-9));
  return { status: marginPct < 0 ? "loss" : marginPct < targetPct ? "low" : "ok", revenue, marginPct, minCredits };
};
