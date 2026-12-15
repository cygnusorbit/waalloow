import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { planEntitlements, plans } from "../db/schema.ts";

type Db = MySql2Database<Record<string, unknown>>;
export type PlanStatus = "active" | "hidden" | "retired";
export type EntitlementRow = { key: string; limitValue: number | null };

const KEY_RE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/;
const PLAN_KEY_RE = /^[a-z][a-z0-9_-]{1,63}$/;

export const listPlans = async (db: Db) => {
  const rows = await db.select().from(plans).orderBy(asc(plans.sortOrder), asc(plans.name));
  const ents = await db.select().from(planEntitlements);
  return rows.map((p) => ({ ...p, entitlements: ents.filter((e) => e.planId === p.id).map((e) => ({ key: e.key, limitValue: e.limitValue })).sort((a, b) => a.key.localeCompare(b.key)) }));
};

export const createPlan = async (db: Db, input: { key: string; name: string }): Promise<string> => {
  const key = input.key.trim().toLowerCase();
  const name = input.name.trim();
  if (!PLAN_KEY_RE.test(key)) throw new Error("Plan key: lowercase letters, numbers, dashes, 2 to 64 characters.");
  if (!name || name.length > 191) throw new Error("Give the plan a name.");
  const all = await db.select({ n: plans.sortOrder }).from(plans);
  const id = randomUUID();
  try {
    await db.insert(plans).values({ id, key, name, sortOrder: Math.max(0, ...all.map((a) => a.n)) + 10 });
  } catch (e) {
    const x = e as { code?: string; cause?: { code?: string } };
    if (x.code === "ER_DUP_ENTRY" || x.cause?.code === "ER_DUP_ENTRY") throw new Error("A plan with that key already exists.");
    throw e;
  }
  return id;
};

export const updatePlan = async (db: Db, id: string, patch: { name?: string; status?: PlanStatus; priceAmount?: number; priceCurrency?: string; billingInterval?: "month" | "year" }) => {
  const set: { name?: string; status?: PlanStatus; priceAmount?: number; priceCurrency?: string; billingInterval?: "month" | "year" } = {};
  if (patch.priceAmount !== undefined) {
    if (!Number.isInteger(patch.priceAmount) || patch.priceAmount < 0 || patch.priceAmount > 100_000_000) throw new Error("Price must be zero or more.");
    set.priceAmount = patch.priceAmount;
  }
  if (patch.priceCurrency !== undefined) {
    if (!/^[A-Za-z]{3}$/.test(patch.priceCurrency)) throw new Error("Currency is a 3-letter code such as USD.");
    set.priceCurrency = patch.priceCurrency.toUpperCase();
  }
  if (patch.billingInterval !== undefined) {
    if (!["month", "year"].includes(patch.billingInterval)) throw new Error("Billing is monthly or yearly.");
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

export const setEntitlements = async (db: Db, planId: string, rows: EntitlementRow[]) => {
  await db.transaction(async (tx) => {
    await tx.delete(planEntitlements).where(eq(planEntitlements.planId, planId));
    if (rows.length) await tx.insert(planEntitlements).values(rows.map((r) => ({ id: randomUUID(), planId, key: r.key, limitValue: r.limitValue })));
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
