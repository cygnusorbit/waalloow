import { eq, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { jobs, webhookDeliveries } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import type { TenantStorage } from "../storage/local.ts";
import type { EmailSource } from "../email/settings.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type Check = { name: string; ok: boolean; detail: string };

/** Quick yes or no for an uptime monitor. Reveals nothing but whether the database answers. */
export const pingDatabase = async (db: Db): Promise<boolean> => {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
};

export const runHealthChecks = async (db: Db, tenantId: string, deps: { storage: TenantStorage; emailSource: EmailSource; now?: Date }): Promise<Check[]> => {
  const checks: Check[] = [];
  const t0 = Date.now();
  const dbOk = await pingDatabase(db);
  checks.push({ name: "Database", ok: dbOk, detail: dbOk ? `Answers in ${Date.now() - t0} ms.` : "The database does not answer." });

  try {
    const [row] = (await db.execute(sql`select count(*) as n from __drizzle_migrations`))[0] as unknown as { n: number | string }[];
    checks.push({ name: "Database updates", ok: true, detail: `${Number(row?.n ?? 0)} migrations applied.` });
  } catch {
    checks.push({ name: "Database updates", ok: false, detail: "The migration table could not be read." });
  }

  try {
    const probe = `health/probe-${Date.now()}`;
    await deps.storage.put(tenantId, probe, Buffer.from("ok"));
    const back = await deps.storage.get(tenantId, probe);
    await deps.storage.removeFolder(tenantId, probe);
    checks.push({ name: "File storage", ok: back?.toString() === "ok", detail: back?.toString() === "ok" ? "Files can be written and read." : "A test file could not be read back." });
  } catch (e) {
    checks.push({ name: "File storage", ok: false, detail: e instanceof Error ? e.message.slice(0, 120) : "Storage failed." });
  }

  checks.push({ name: "Email", ok: deps.emailSource !== "none", detail: deps.emailSource === "none" ? "No email sender is set up." : `A sender is set up (${deps.emailSource}).` });

  const s = scoped(db, { tenantId });
  const failedJobs = (await s.select(jobs, eq(jobs.status, "failed")).limit(200)).length;
  const queued = (await s.select(jobs, eq(jobs.status, "queued")).limit(200)).length;
  checks.push({ name: "Job queue", ok: failedJobs === 0, detail: `${queued} waiting, ${failedJobs} failed.` });
  const failedHooks = (await s.select(webhookDeliveries, eq(webhookDeliveries.status, "failed")).limit(200)).length;
  checks.push({ name: "Webhooks", ok: failedHooks === 0, detail: failedHooks === 0 ? "No failed deliveries." : `${failedHooks} deliveries failed.` });
  return checks;
};
