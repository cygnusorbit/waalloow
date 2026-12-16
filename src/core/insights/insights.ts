import { and, desc, eq, gte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { aiUsage, auditLog, creditLedger, jobs, orders, tenantUsers, userSubscriptions, webhookDeliveries } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { getAiSettings, monthSpend } from "../ai/usage.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class InsightsError extends Error {}

export const RANGES = [7, 30, 90] as const;
const MAX_ROWS = 20000;
const day = 86_400_000;

export type Dashboard = {
  days: number;
  revenue: { currency: string; total: number }[];
  paidOrders: number;
  refundedOrders: number;
  newCustomers: number;
  activePaidPlans: number;
  creditsSpent: number;
  creditsBought: number;
  aiCost: { currency: string; total: number; calls: number; failed: number };
  /** The period cut into equal buckets, oldest first, for charts. `start` is the first moment of the bucket. */
  series: { start: Date; paidOrders: number; revenue: number; newCustomers: number; creditsSpent: number }[];
  truncated: boolean;
};

export const SERIES_BUCKETS = 7;

/** Revenue, usage and cost for the last `days` days, from orders, the credit ledger, AI usage and the customer list. */
export const getDashboard = async (db: Db, tenantId: string, days: number, now: Date = new Date()): Promise<Dashboard> => {
  if (!RANGES.includes(days as (typeof RANGES)[number])) throw new InsightsError("Choose 7, 30 or 90 days.");
  const since = new Date(now.getTime() - days * day);
  const s = scoped(db, { tenantId });
  const [ord, led, ai, users, subs] = await Promise.all([
    s.select(orders, gte(orders.createdAt, since)).limit(MAX_ROWS),
    s.select(creditLedger, gte(creditLedger.createdAt, since)).limit(MAX_ROWS),
    s.select(aiUsage, gte(aiUsage.createdAt, since)).limit(MAX_ROWS),
    s.select(tenantUsers, gte(tenantUsers.createdAt, since)).limit(MAX_ROWS),
    s.select(userSubscriptions, eq(userSubscriptions.status, "active")).limit(MAX_ROWS),
  ]);
  const byCurrency = new Map<string, number>();
  for (const o of ord) if (o.status === "paid") byCurrency.set(o.currency, (byCurrency.get(o.currency) ?? 0) + o.total);
  const aiCurrency = ai[0]?.currency ?? "USD";
  const width = (days * day) / SERIES_BUCKETS;
  const slot = (at: Date) => Math.min(SERIES_BUCKETS - 1, Math.max(0, Math.floor((at.getTime() - since.getTime()) / width)));
  const series = Array.from({ length: SERIES_BUCKETS }, (_, i) => ({ start: new Date(since.getTime() + i * width), paidOrders: 0, revenue: 0, newCustomers: 0, creditsSpent: 0 }));
  for (const o of ord) if (o.status === "paid") { const b = series[slot(o.createdAt)]!; b.paidOrders += 1; b.revenue += o.total; }
  for (const u of users) series[slot(u.createdAt)]!.newCustomers += 1;
  for (const l of led) if (l.delta < 0) series[slot(l.createdAt)]!.creditsSpent -= l.delta;
  return {
    days,
    revenue: [...byCurrency].map(([currency, total]) => ({ currency, total })),
    paidOrders: ord.filter((o) => o.status === "paid").length,
    refundedOrders: ord.filter((o) => o.status === "refunded").length,
    newCustomers: users.length,
    activePaidPlans: subs.length,
    creditsSpent: led.filter((l) => l.delta < 0).reduce((n, l) => n - l.delta, 0),
    creditsBought: led.filter((l) => l.delta > 0 && l.reason.startsWith("purchase")).reduce((n, l) => n + l.delta, 0),
    aiCost: { currency: aiCurrency, total: ai.reduce((n, a) => n + a.cost, 0), calls: ai.length, failed: ai.filter((a) => a.status === "failed").length },
    series,
    truncated: [ord, led, ai, users, subs].some((r) => r.length >= MAX_ROWS),
  };
};

export type Activity = { at: Date; kind: "audit" | "order"; text: string };

/** The newest things that happened: Master changes from the audit log and orders. */
export const listActivity = async (db: Db, tenantId: string, limit = 50): Promise<Activity[]> => {
  const s = scoped(db, { tenantId });
  const [audit, ord] = await Promise.all([
    s.select(auditLog).orderBy(desc(auditLog.createdAt)).limit(limit),
    s.select(orders).orderBy(desc(orders.createdAt)).limit(limit),
  ]);
  const items: Activity[] = [
    ...audit.map((a) => ({ at: a.createdAt, kind: "audit" as const, text: `${a.action}${a.target ? ` (${a.target})` : ""}` })),
    ...ord.map((o) => ({ at: o.createdAt, kind: "order" as const, text: `Order ${o.status}: ${o.kind === "credits" ? `${o.credits ?? 0} credits` : "backdrop"}, ${(o.total / 100).toFixed(2)} ${o.currency}` })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
};

/** When each alert shows. A threshold of 0 switches that alert off. */
export type AlertSettings = { aiBudgetPercent: number; failedWebhooks: number; failedJobs: number; failedAiCalls: number };
export const DEFAULT_ALERTS: AlertSettings = { aiBudgetPercent: 80, failedWebhooks: 1, failedJobs: 1, failedAiCalls: 5 };
const NAMESPACE = "alerts";
const KEY = Buffer.alloc(32);

export const getAlertSettings = async (db: Db, tenantId: string): Promise<AlertSettings> => ({ ...DEFAULT_ALERTS, ...((await getTenantConfig<Partial<AlertSettings>>(db, tenantId, NAMESPACE, KEY)) ?? {}) });

const whole = (raw: string, label: string, max: number): number => {
  const t = raw.trim();
  if (!/^\d+$/.test(t) || Number(t) > max) throw new InsightsError(`${label} must be a whole number from 0 to ${max}.`);
  return Number(t);
};

export const saveAlertSettings = async (db: Db, tenantId: string, raw: Record<keyof AlertSettings, string>): Promise<AlertSettings> => {
  const clean: AlertSettings = {
    aiBudgetPercent: whole(raw.aiBudgetPercent, "AI budget used (%)", 100),
    failedWebhooks: whole(raw.failedWebhooks, "Failed webhook deliveries", 1000),
    failedJobs: whole(raw.failedJobs, "Failed jobs", 1000),
    failedAiCalls: whole(raw.failedAiCalls, "Failed AI calls in 24 hours", 1000),
  };
  await setTenantConfig(db, tenantId, NAMESPACE, clean, KEY);
  return clean;
};

export type Alert = { key: string; text: string; href: string };

/** The alerts that are on right now. Nothing is stored: each check reads the live numbers. */
export const getAlerts = async (db: Db, tenantId: string, secretsKey: Buffer, now: Date = new Date()): Promise<Alert[]> => {
  const cfg = await getAlertSettings(db, tenantId);
  const s = scoped(db, { tenantId });
  const out: Alert[] = [];
  if (cfg.aiBudgetPercent > 0) {
    const ai = await getAiSettings(db, tenantId, secretsKey);
    if (ai.monthlyBudget > 0) {
      const spent = await monthSpend(db, tenantId, now);
      const pct = Math.round((spent / ai.monthlyBudget) * 100);
      if (pct >= cfg.aiBudgetPercent) out.push({ key: "ai-budget", text: `AI spending is at ${pct}% of the monthly budget.`, href: "/admin/ai-providers" });
    }
  }
  if (cfg.failedWebhooks > 0) {
    const n = (await s.select(webhookDeliveries, eq(webhookDeliveries.status, "failed")).limit(1000)).length;
    if (n >= cfg.failedWebhooks) out.push({ key: "webhooks", text: `${n} webhook ${n === 1 ? "delivery has" : "deliveries have"} failed.`, href: "/admin/webhooks" });
  }
  if (cfg.failedJobs > 0) {
    const n = (await s.select(jobs, eq(jobs.status, "failed")).limit(1000)).length;
    if (n >= cfg.failedJobs) out.push({ key: "jobs", text: `${n} ${n === 1 ? "job has" : "jobs have"} failed.`, href: "/admin/jobs" });
  }
  if (cfg.failedAiCalls > 0) {
    const since = new Date(now.getTime() - day);
    const n = (await s.select(aiUsage, and(eq(aiUsage.status, "failed"), gte(aiUsage.createdAt, since))).limit(1000)).length;
    if (n >= cfg.failedAiCalls) out.push({ key: "ai-failures", text: `${n} AI calls failed in the last 24 hours.`, href: "/admin/ai-providers" });
  }
  return out;
};
