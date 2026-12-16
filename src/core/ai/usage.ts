import { randomUUID } from "node:crypto";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { aiUsage } from "../db/schema.ts";
import { maintenanceNotice } from "../ops/ops.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";
import { scoped } from "../db/scoped.ts";
import { decimalsFor } from "../plans/price.ts";
import { getImageProvider, listImageProviders, type ImageProvider } from "./image-provider.ts";
import { AI_VENDORS, buildVendorProvider, getVendorKeys, type AiVendor } from "./vendor-keys.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class AiSettingsError extends Error {}
/** The month's AI budget is used up. The message is safe to show to a customer. */
export class AiBudgetError extends Error {}

export const AI_ACTIONS = ["image", "loop", "assistant"] as const;
export type AiAction = (typeof AI_ACTIONS)[number];
export const AI_ACTION_LABELS: Record<AiAction, string> = { image: "Backdrop image", loop: "Loop video", assistant: "Setup assistant answer" };

/** `provider` is "" to follow the server setting (AI_IMAGE_PROVIDER). Costs and the budget are in minor units of the General currency; budget 0 means no limit. */
export type AiSettings = { provider: string; costs: Record<AiAction, number>; monthlyBudget: number };
export const EMPTY_AI_SETTINGS: AiSettings = { provider: "", costs: { image: 0, loop: 0, assistant: 0 }, monthlyBudget: 0 };
const MAX_MINOR = 100_000_000;
const NAMESPACE = "ai";

/** "0.05" in a currency with `digits` decimals becomes minor units. Blank is 0. */
export const parseMoneyInput = (text: string, digits: number, label: string): number => {
  const t = text.trim();
  if (t === "") return 0;
  const m = /^(\d{1,9})(?:\.(\d+))?$/.exec(t);
  if (!m || (m[2]?.length ?? 0) > digits) throw new AiSettingsError(`${label} must be an amount with up to ${digits} decimal places.`);
  const minor = Number(m[1]) * 10 ** digits + Number((m[2] ?? "").padEnd(digits, "0") || 0);
  if (minor > MAX_MINOR) throw new AiSettingsError(`${label} is too large.`);
  return minor;
};

/** Minor units back to the text a person typed (5 cents in USD shows as "0.05"; 0 shows as empty). */
export const minorToInput = (minor: number, currency: string): string => (minor === 0 ? "" : (minor / 10 ** decimalsFor(currency)).toFixed(decimalsFor(currency)));

export const validateAiSettings = (raw: { provider: string; image: string; loop: string; assistant: string; monthlyBudget: string }, currency: string, known: string[]): AiSettings => {
  const provider = raw.provider.trim();
  if (provider && !known.includes(provider)) throw new AiSettingsError("That provider is not available on this server.");
  const d = decimalsFor(currency);
  return {
    provider,
    costs: {
      image: parseMoneyInput(raw.image, d, "Cost per backdrop image"),
      loop: parseMoneyInput(raw.loop, d, "Cost per loop video"),
      assistant: parseMoneyInput(raw.assistant, d, "Cost per assistant answer"),
    },
    monthlyBudget: parseMoneyInput(raw.monthlyBudget, d, "Monthly budget"),
  };
};

export const getAiSettings = async (db: Db, tenantId: string, key: Buffer): Promise<AiSettings> => {
  const v = await getTenantConfig<Partial<AiSettings>>(db, tenantId, NAMESPACE, key);
  const n = (x: unknown) => (typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= MAX_MINOR ? x : 0);
  return {
    provider: typeof v?.provider === "string" ? v.provider : "",
    costs: { image: n(v?.costs?.image), loop: n(v?.costs?.loop), assistant: n(v?.costs?.assistant) },
    monthlyBudget: n(v?.monthlyBudget),
  };
};

export const saveAiSettings = (db: Db, tenantId: string, s: AiSettings, key: Buffer) => setTenantConfig(db, tenantId, NAMESPACE, s, key);

/** First moment of the calendar month (UTC) that contains `now`, and of the next one. */
export const monthBounds = (now: Date): { start: Date; end: Date } => ({
  start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
  end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
});

/** Money spent on AI this month (successful calls only), in minor units. */
export const monthSpend = async (db: Db, tenantId: string, now = new Date()): Promise<number> => {
  const { start, end } = monthBounds(now);
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${aiUsage.cost}), 0)` })
    .from(aiUsage)
    .where(and(eq(aiUsage.tenantId, tenantId), eq(aiUsage.status, "ok"), gte(aiUsage.createdAt, start), lt(aiUsage.createdAt, end)));
  return Number(row?.total ?? 0);
};

export const AI_BUDGET_MESSAGE = "This feature is paused for now. Please try again later.";

/** Throws AiBudgetError when one more call would pass the monthly budget. Does nothing when no budget is set. */
export const assertAiBudget = async (db: Db, tenantId: string, action: AiAction, key: Buffer, now = new Date(), unitCost?: number): Promise<AiSettings> => {
  // While maintenance is on, no AI call is made (it would cost money for a site nobody can use).
  const notice = await maintenanceNotice(db, tenantId, key);
  if (notice) throw new AiBudgetError(notice);
  const s = await getAiSettings(db, tenantId, key);
  if (s.monthlyBudget > 0 && (await monthSpend(db, tenantId, now)) + (unitCost ?? s.costs[action]) > s.monthlyBudget) throw new AiBudgetError(AI_BUDGET_MESSAGE);
  return s;
};

/**
 * Runs one AI call: refuses it when the monthly budget is used up, then records it (cost for a success, 0 for a failure).
 * `unitCost` is what this one kind of call costs us (set per tool on the Credits page); without it the cost of the AI action applies.
 * The record never hides the real error: if saving it fails, the call's own result or error still comes through.
 */
export const metered = async <T>(
  db: Db,
  args: { tenantId: string; module: string; action: AiAction; provider: string; key: Buffer; unitCost?: number },
  fn: () => Promise<T>,
): Promise<T> => {
  const settings = await assertAiBudget(db, args.tenantId, args.action, args.key, new Date(), args.unitCost);
  const currency = (await getGeneralSettings(db, args.tenantId)).currency || "USD";
  const log = async (status: "ok" | "failed") => {
    try {
      await scoped(db, { tenantId: args.tenantId }).insert(aiUsage, {
        id: randomUUID(), module: args.module, action: args.action, provider: args.provider, status, cost: status === "ok" ? (args.unitCost ?? settings.costs[args.action]) : 0, currency,
      });
    } catch (e) {
      console.error("[ai] usage could not be recorded:", e instanceof Error ? e.message : e);
    }
  };
  try {
    const out = await fn();
    await log("ok");
    return out;
  } catch (e) {
    await log("failed");
    throw e;
  }
};

/** The image provider to use: the one the Master picked, if this server has it; otherwise `fallback` (the server setting). */
export const resolveImageProvider = async (db: Db, tenantId: string, key: Buffer, fallback: ImageProvider): Promise<ImageProvider> => {
  const { provider } = await getAiSettings(db, tenantId, key);
  // A key saved on the AI providers and cost page wins over the server's own key for that vendor.
  if ((AI_VENDORS as readonly string[]).includes(provider)) {
    const saved = (await getVendorKeys(db, tenantId, key))[provider as AiVendor];
    if (saved) return buildVendorProvider(provider as AiVendor, saved);
  }
  return provider && listImageProviders().includes(provider) ? getImageProvider(provider) : fallback;
};

export type UsageRow = { month: string; module: string; action: string; ok: number; failed: number; cost: number };

/** Calls and cost by month, module and action, newest month first. */
export const usageByMonth = async (db: Db, tenantId: string, months = 6, now = new Date()): Promise<UsageRow[]> => {
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
  const rows = await scoped(db, { tenantId }).select(aiUsage, gte(aiUsage.createdAt, since));
  const map = new Map<string, UsageRow>();
  for (const r of rows) {
    const month = r.createdAt.toISOString().slice(0, 7);
    const k = `${month}|${r.module}|${r.action}`;
    const row = map.get(k) ?? { month, module: r.module, action: r.action, ok: 0, failed: 0, cost: 0 };
    if (r.status === "ok") { row.ok += 1; row.cost += r.cost; } else row.failed += 1;
    map.set(k, row);
  }
  return [...map.values()].sort((a, b) => (a.month === b.month ? `${a.module}${a.action}`.localeCompare(`${b.module}${b.action}`) : b.month.localeCompare(a.month)));
};
