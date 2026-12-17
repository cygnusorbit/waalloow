import { randomUUID } from "node:crypto";
import { asc, count, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { planEntitlements, plans, prices, tenantSubscriptions, userSubscriptions } from "../db/schema.ts";
import { FREE_PLAN_KEY } from "../subscriptions/service.ts";
import { PLAN_INTERVALS, type PlanInterval } from "./interval.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type PlanStatus = "active" | "hidden" | "retired";
export type EntitlementRow = { key: string; limitValue: number | null; durationDays?: number | null };

const KEY_RE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/;
const PLAN_KEY_RE = /^[a-z][a-z0-9_-]{1,63}$/;

export const listPlans = async (db: Db) => {
  const rows = await db.select().from(plans).orderBy(asc(plans.sortOrder), asc(plans.name));
  const ents = await db.select().from(planEntitlements);
  return rows.map((p) => ({ ...p, entitlements: ents.filter((e) => e.planId === p.id).map((e) => ({ key: e.key, limitValue: e.limitValue, durationDays: e.durationDays })).sort((a, b) => a.key.localeCompare(b.key)) }));
};

export const createPlan = async (db: Db, input: { key: string; name: string; billingInterval?: PlanInterval }): Promise<string> => {
  const key = input.key.trim().toLowerCase();
  const name = input.name.trim();
  if (!PLAN_KEY_RE.test(key)) throw new Error("Plan key: lowercase letters, numbers, dashes, 2 to 64 characters.");
  if (!name || name.length > 191) throw new Error("Give the plan a name.");
  const all = await db.select({ n: plans.sortOrder }).from(plans);
  const id = randomUUID();
  try {
    await db.insert(plans).values({ id, key, name, billingInterval: input.billingInterval ?? "month", sortOrder: Math.max(0, ...all.map((a) => a.n)) + 10 });
  } catch (e) {
    const x = e as { code?: string; cause?: { code?: string } };
    if (x.code === "ER_DUP_ENTRY" || x.cause?.code === "ER_DUP_ENTRY") throw new Error("A plan with that key already exists.");
    throw e;
  }
  return id;
};

export const updatePlan = async (db: Db, id: string, patch: { name?: string; status?: PlanStatus; priceAmount?: number; priceCurrency?: string; billingInterval?: PlanInterval }) => {
  const set: { name?: string; status?: PlanStatus; priceAmount?: number; priceCurrency?: string; billingInterval?: PlanInterval } = {};
  if (patch.priceAmount !== undefined) {
    if (!Number.isInteger(patch.priceAmount) || patch.priceAmount < 0 || patch.priceAmount > 100_000_000) throw new Error("Price must be zero or more.");
    set.priceAmount = patch.priceAmount;
  }
  if (patch.priceCurrency !== undefined) {
    if (!/^[A-Za-z]{3}$/.test(patch.priceCurrency)) throw new Error("Currency is a 3-letter code such as USD.");
    set.priceCurrency = patch.priceCurrency.toUpperCase();
  }
  if (patch.billingInterval !== undefined) {
    if (!PLAN_INTERVALS.includes(patch.billingInterval)) throw new Error("Billing is monthly, yearly or a single payment.");
    set.billingInterval = patch.billingInterval;
  }
  if (patch.name !== undefined) {
    const n = patch.name.trim();
    if (!n || n.length > 191) throw new Error("Give the plan a name.");
    set.name = n;
  }
  if (patch.status !== undefined) {
    if (!["active", "hidden", "retired"].includes(patch.status)) throw new Error("Unknown status.");
    set.status = patch.status;
  }
  if (Object.keys(set).length) await db.update(plans).set(set).where(eq(plans.id, id));
};

/** Parses lines like `backscreen` or `bs.samples_per_day=20` (blank limit = unlimited). Throws on bad lines. */
export const parseEntitlements = (text: string, allowedModules: string[]): EntitlementRow[] => {
  const out = new Map<string, number | null>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const [k, v, extra] = line.split("=").map((s) => s.trim());
    if (extra !== undefined || !k || !KEY_RE.test(k)) throw new Error(`Not a valid line: "${line}"`);
    const mod = k.split(".")[0]!;
    if (!allowedModules.includes(mod) && !k.includes(".")) throw new Error(`Unknown module: ${k}`);
    let limit: number | null = null;
    if (v !== undefined && v !== "") {
      if (!/^\d{1,9}$/.test(v)) throw new Error(`Limit must be a whole number: "${line}"`);
      limit = Number(v);
    }
    out.set(k, limit);
  }
  return [...out].map(([key, limitValue]) => ({ key, limitValue }));
};

/** Reads the unlock rows the form sends (a JSON list of key, limit, days). Blank rows are skipped; anything else wrong throws a plain sentence. */
export const parseUnlocks = (json: string, allowedModules: string[]): EntitlementRow[] => {
  const unreadable = () => new Error("The list of what the plan unlocks could not be read. Reload the page and try again.");
  let raw: unknown;
  try {
    raw = JSON.parse(json || "[]");
  } catch {
    throw unreadable();
  }
  if (!Array.isArray(raw)) throw unreadable();
  const out = new Map<string, EntitlementRow>();
  for (const item of raw) {
    const r = (item ?? {}) as { key?: unknown; limit?: unknown; days?: unknown };
    const key = String(r.key ?? "").trim();
    if (!key) continue;
    if (!KEY_RE.test(key) || (!key.includes(".") && !allowedModules.includes(key))) throw new Error(`Unknown item: ${key}`);
    if (out.has(key)) throw new Error(`"${key}" is listed twice.`);
    const limit = String(r.limit ?? "").trim();
    const days = String(r.days ?? "").trim();
    if (limit !== "" && !/^\d{1,9}$/.test(limit)) throw new Error(`Limit must be a whole number: "${key}"`);
    if (days !== "" && (!/^\d{1,5}$/.test(days) || Number(days) < 1)) throw new Error(`Duration must be 1 or more days: "${key}"`);
    out.set(key, { key, limitValue: limit === "" ? null : Number(limit), durationDays: days === "" ? null : Number(days) });
  }
  return [...out.values()];
};

export const setEntitlements = async (db: Db, planId: string, rows: EntitlementRow[]) => {
  await db.transaction(async (tx) => {
    await tx.delete(planEntitlements).where(eq(planEntitlements.planId, planId));
    if (rows.length) await tx.insert(planEntitlements).values(rows.map((r) => ({ id: randomUUID(), planId, key: r.key, limitValue: r.limitValue, durationDays: r.durationDays ?? null })));
  });
};

/** A new order may list some of the plans (one tab of the page), each once, and only plans that exist. */
export const checkPlanOrder = (existing: string[], next: string[]): void => {
  if (next.length === 0 || new Set(next).size !== next.length || next.some((id) => !existing.includes(id))) {
    throw new Error("The plan list changed. Reload the page and try again.");
  }
};

/** Saves a new order for the plans listed. They swap among the places they already held, so plans on another tab keep theirs. */
export const reorderPlans = async (db: Db, ids: string[]) => {
  const rows = await db.select({ id: plans.id, sortOrder: plans.sortOrder }).from(plans);
  checkPlanOrder(rows.map((r) => r.id), ids);
  let last = Number.NEGATIVE_INFINITY;
  const places = ids.map((id) => rows.find((r) => r.id === id)!.sortOrder).sort((a, b) => a - b).map((p) => (last = Math.max(p, last + 1)));
  await db.transaction(async (tx) => {
    for (const [i, id] of ids.entries()) await tx.update(plans).set({ sortOrder: places[i]! }).where(eq(plans.id, id));
  });
};

/** A plan is still in use. The action can offer to delete it anyway. */
export class PlanInUseError extends Error {}

/** Who still uses a plan. A plan with any of these cannot be deleted. */
export type PlanUse = { customers: number; workspaces: number; prices: number };

/** Throws a plain sentence when the plan must stay. */
export const checkPlanDeletable = (plan: { key: string }, use: PlanUse): void => {
  if (plan.key === FREE_PLAN_KEY) throw new Error("The free plan is what everyone gets by default, so it cannot be deleted.");
  const parts = [
    use.customers ? `${use.customers} customer plan${use.customers === 1 ? "" : "s"}` : "",
    use.workspaces ? `${use.workspaces} workspace plan${use.workspaces === 1 ? "" : "s"}` : "",
    use.prices ? `${use.prices} price${use.prices === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  if (parts.length) throw new PlanInUseError(`This plan is still used by ${parts.join(", ")}. Set it to Retired instead, so nobody new can get it.`);
};

/** Deletes a plan and what it unlocks. Refuses when the free plan or when anything still uses it. */
/** Deletes a plan and what it unlocks. With force, the customers on it (and its prices) are removed too, so they fall back to the Free plan; a workspace plan or the Free plan is never removed. */
export const deletePlan = async (db: Db, id: string, opts: { force?: boolean } = {}) => {
  const [plan] = await db.select().from(plans).where(eq(plans.id, id));
  if (!plan) throw new Error("That plan no longer exists. Reload the page.");
  const [c] = await db.select({ n: count() }).from(userSubscriptions).where(eq(userSubscriptions.planId, id));
  const [w] = await db.select({ n: count() }).from(tenantSubscriptions).where(eq(tenantSubscriptions.planId, id));
  const [p] = await db.select({ n: count() }).from(prices).where(eq(prices.planId, id));
  const use = { customers: c?.n ?? 0, workspaces: w?.n ?? 0, prices: p?.n ?? 0 };
  checkPlanDeletable(plan, opts.force ? { ...use, customers: 0, prices: 0 } : use);
  await db.transaction(async (tx) => {
    if (opts.force) {
      await tx.delete(userSubscriptions).where(eq(userSubscriptions.planId, id));
      await tx.delete(prices).where(eq(prices.planId, id));
    }
    await tx.delete(planEntitlements).where(eq(planEntitlements.planId, id));
    await tx.delete(plans).where(eq(plans.id, id));
  });
};

export const movePlan = async (db: Db, id: string, delta: -1 | 1) => {
  const ordered = await db.select().from(plans).orderBy(asc(plans.sortOrder), asc(plans.name));
  const i = ordered.findIndex((p) => p.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ordered.length) return;
  const next = [...ordered];
  const [it] = next.splice(i, 1);
  next.splice(j, 0, it!);
  await db.transaction(async (tx) => {
    for (const [idx, p] of next.entries()) await tx.update(plans).set({ sortOrder: (idx + 1) * 10 }).where(eq(plans.id, p.id));
  });
};
