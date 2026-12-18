import { inArray } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { planEntitlements, userSubscriptions } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { addCredits } from "../payments/ledger.ts";
import { expiryDate } from "../payments/credit-pools.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** The credits a plan can include, and how often they are given. The key is stored with the plan's other entitlements. */
export const CREDIT_PERIODS = [
  { period: "once", key: "credits.once", refill: "never", label: "Never", words: "once" },
  { period: "week", key: "credits.weekly", refill: "week", label: "Every week", words: "every week" },
  { period: "month", key: "credits.monthly", refill: "month", label: "Every month", words: "every month" },
  { period: "year", key: "credits.yearly", refill: "year", label: "Every year", words: "every year" },
] as const;
export type CreditPeriod = (typeof CREDIT_PERIODS)[number]["period"];

/** The total credits a plan gives and how often they are given again, read from the plan's entitlements. Empty when none. */
export const readPlanCredits = (entitlements: { key: string; limitValue: number | null }[]): { total: string; refill: string } => {
  const hit = CREDIT_PERIODS.map((c) => ({ c, n: entitlements.find((e) => e.key === c.key)?.limitValue ?? 0 })).find((x) => x.n > 0);
  return hit ? { total: String(hit.n), refill: hit.c.refill } : { total: "", refill: "never" };
};
export const CREDIT_KEYS: string[] = CREDIT_PERIODS.map((p) => p.key);

/**
 * Plan credits belong to a module (key as in the module registry) or to nobody in particular ("" = any module).
 * They are stored with the plan's other entitlements: "credits.monthly" for any module, "credits.monthly@backscreen" for one module,
 * and the days after which they lapse in "credits.expire_days" or "credits.expire_days@backscreen". Bought credit packs never expire and stay shared.
 */
export const CREDIT_MODULES = ["backscreen", "creativestudio"] as const;
export const creditKey = (base: string, module: string): string => (module ? `${base}@${module}` : base);
export const EXPIRE_KEY = "credits.expire_days";
export const isCreditKey = (key: string): boolean => key.startsWith("credits.");

/** The credits of one scope (a module, or "" for any module) read from a plan's entitlements. */
export const readScopeCredits = (entitlements: { key: string; limitValue: number | null }[], module: string): { total: string; refill: string; expireDays: string } => {
  const hit = CREDIT_PERIODS.map((c) => ({ c, n: entitlements.find((e) => e.key === creditKey(c.key, module))?.limitValue ?? 0 })).find((x) => x.n > 0);
  const days = entitlements.find((e) => e.key === creditKey(EXPIRE_KEY, module))?.limitValue ?? 0;
  return { total: hit ? String(hit.n) : "", refill: hit ? hit.c.refill : "never", expireDays: days > 0 ? String(days) : "" };
};

/** The credits of a plan as words, for example "40 credits every month", "10 credits once" or "0 credits". */
export const creditsLine = (entitlements: { key: string; limitValue: number | null }[]): string => {
  const hit = CREDIT_PERIODS.map((c) => ({ c, n: entitlements.find((e) => e.key === c.key)?.limitValue ?? 0 })).find((x) => x.n > 0);
  return hit ? `${hit.n} ${hit.n === 1 ? "credit" : "credits"} ${hit.c.words}` : "0 credits";
};

const WEEK = 7 * 86_400_000;

/** How many whole periods have passed since the plan started. 0 is the first period, which begins the day they get the plan. */
export const periodsElapsed = (start: Date, now: Date, period: CreditPeriod): number => {
  if (period === "once" || now.getTime() < start.getTime()) return 0;
  if (period === "week") return Math.floor((now.getTime() - start.getTime()) / WEEK);
  const months = (now.getUTCFullYear() - start.getUTCFullYear()) * 12 + now.getUTCMonth() - start.getUTCMonth();
  const reached = new Date(start);
  reached.setUTCMonth(start.getUTCMonth() + months);
  const whole = reached.getTime() > now.getTime() ? months - 1 : months;
  return period === "year" ? Math.floor(whole / 12) : whole;
};

export const isLive = (s: { status: string; graceUntil: Date | null; currentPeriodEnd: Date | null }, now: Date) =>
  s.status === "past_due" ? Boolean(s.graceUntil && s.graceUntil.getTime() > now.getTime()) : !s.currentPeriodEnd || s.currentPeriodEnd.getTime() > now.getTime();

/**
 * Gives every customer of this tenant the credits their plan includes for the period they are in now.
 * Safe to run again and again: each (subscription, period, number) is given once, because the ledger refuses a repeated key.
 * Returns how many grants were made this time.
 */
export const grantPlanCredits = async (db: Db, tenantId: string, now = new Date()): Promise<number> => {
  const subs = (await scoped(db, { tenantId }).select(userSubscriptions, inArray(userSubscriptions.status, ["active", "past_due"])).limit(2000)).filter((s) => isLive(s, now));
  if (!subs.length) return 0;
  const planIds = [...new Set(subs.map((s) => s.planId))];
  const rows = (await db.select().from(planEntitlements).where(inArray(planEntitlements.planId, planIds))).filter((r) => isCreditKey(r.key));
  let granted = 0;
  for (const sub of subs) {
    for (const scope of ["", ...CREDIT_MODULES]) {
      const days = rows.find((r) => r.planId === sub.planId && r.key === creditKey(EXPIRE_KEY, scope))?.limitValue ?? 0;
      for (const c of CREDIT_PERIODS) {
        const amount = rows.find((r) => r.planId === sub.planId && r.key === creditKey(c.key, scope))?.limitValue ?? 0;
        if (amount <= 0) continue;
        const n = periodsElapsed(sub.createdAt, now, c.period);
        // The key of the shared (any scope) grant is unchanged from before, so a period already given is never given twice.
        const keyPart = scope ? `${scope}:${c.period}` : c.period;
        const { applied } = await addCredits(db, {
          tenantId, userId: sub.userId, amount, reason: "plan_credits", refType: "subscription", refId: sub.id, idempotencyKey: `plan:${sub.id}:${keyPart}:${n}`,
          module: scope || undefined, expiresAt: expiryDate(now, days) ?? undefined,
        });
        if (applied) granted++;
      }
    }
  }
  return granted;
};
