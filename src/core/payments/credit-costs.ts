import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class CreditCostError extends Error {}

export type CreditAction = { key: string; module: string; label: string; defaultCost: number };

/** What a loop video costs when the Master has not changed it. */
export const DEFAULT_LOOP_CREDIT_COST = 5;

/** Every action that spends credits. A new module or tool adds its row here and gets a field on the Credits page. */
export const CREDIT_ACTIONS: readonly CreditAction[] = [
  { key: "backscreen.loop", module: "BackScreen", label: "Loop video", defaultCost: DEFAULT_LOOP_CREDIT_COST },
  { key: "creativestudio.remove-background", module: "CreativeStudio", label: "Remove background", defaultCost: 2 },
  { key: "creativestudio.upscale", module: "CreativeStudio", label: "Upscale", defaultCost: 3 },
  { key: "creativestudio.vectorize", module: "CreativeStudio", label: "Vectorize", defaultCost: 2 },
  { key: "creativestudio.generate-image", module: "CreativeStudio", label: "Generate image", defaultCost: 4 },
  { key: "creativestudio.edit-photo", module: "CreativeStudio", label: "Edit photo", defaultCost: 4 },
  { key: "creativestudio.restyle", module: "CreativeStudio", label: "Restyle", defaultCost: 4 },
  { key: "creativestudio.expand-image", module: "CreativeStudio", label: "Expand image", defaultCost: 4 },
  { key: "creativestudio.enhance", module: "CreativeStudio", label: "Enhance", defaultCost: 1 },
  { key: "creativestudio.design-poster", module: "CreativeStudio", label: "Design poster", defaultCost: 5 },
  { key: "creativestudio.brand-mockup", module: "CreativeStudio", label: "Brand mockup", defaultCost: 1 },
  { key: "creativestudio.logo-designer", module: "CreativeStudio", label: "Logo designer", defaultCost: 6 },
  { key: "creativestudio.headshots", module: "CreativeStudio", label: "Headshots", defaultCost: 8 },
];

const NAMESPACE = "credit_costs";
const MAX_COST = 10000;

const validCost = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_COST;

/** Checks the form: every action needs a whole number from 1 to 10000. */
export const validateCreditCosts = (raw: Record<string, string>): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const a of CREDIT_ACTIONS) {
    const text = String(raw[a.key] ?? "").trim();
    const n = Number(text);
    if (!/^\d+$/.test(text) || !validCost(n)) throw new CreditCostError(`${a.module}: ${a.label} must be a whole number from 1 to ${MAX_COST}.`);
    out[a.key] = n;
  }
  return out;
};

/** Saved costs over the defaults, so a missing or damaged value falls back to the default. */
export const getCreditCosts = async (db: Db, tenantId: string, key: Buffer): Promise<Record<string, number>> => {
  const stored = (await getTenantConfig<Record<string, unknown>>(db, tenantId, NAMESPACE, key)) ?? {};
  return Object.fromEntries(CREDIT_ACTIONS.map((a) => [a.key, validCost(stored[a.key]) ? (stored[a.key] as number) : a.defaultCost]));
};

export const getCreditCost = async (db: Db, tenantId: string, key: Buffer, actionKey: string): Promise<number> => {
  const cost = (await getCreditCosts(db, tenantId, key))[actionKey];
  if (cost === undefined) throw new CreditCostError(`Unknown credit action "${actionKey}".`);
  return cost;
};

export const saveCreditCosts = (db: Db, tenantId: string, costs: Record<string, number>, key: Buffer) => setTenantConfig(db, tenantId, NAMESPACE, costs, key);
