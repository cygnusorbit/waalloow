import { randomUUID } from "node:crypto";
import { and, desc, eq, lte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { bsProjects, jobs, shareLinks, tenants, workspaceLibrary } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { getOps } from "../ops/ops.ts";
import { grantPlanCredits } from "../plans/plan-credits.ts";
import { deliverDue } from "../webhooks/webhooks.ts";
import type { TenantStorage } from "../storage/local.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const JOB_TYPES = { cleanup_backdrops: "Delete old free samples and drafts" } as const;
export type JobType = keyof typeof JOB_TYPES;
export const isJobType = (t: string): t is JobType => t in JOB_TYPES;

const BACKOFF_MINUTES = [5, 30, 120];
const DAY = 86_400_000;

export const enqueueJob = async (db: Db, tenantId: string, type: JobType, payload: Record<string, unknown> = {}, runAfter = new Date()): Promise<string> => {
  const id = randomUUID();
  // The column keeps whole seconds and MySQL rounds a fraction up: floor it so the job is never stored later than asked.
  const storedRunAfter = new Date(Math.floor(runAfter.getTime() / 1000) * 1000);
  await scoped(db, { tenantId }).insert(jobs, { id, type, payload: JSON.stringify(payload), runAfter: storedRunAfter });
  return id;
};

export const listJobs = (db: Db, tenantId: string, limit = 100) => scoped(db, { tenantId }).select(jobs).orderBy(desc(jobs.createdAt)).limit(limit);

/** Failed or cancelled jobs go back in the queue with no tries used. */
export const retryJob = async (db: Db, tenantId: string, id: string): Promise<boolean> => {
  const [j] = await scoped(db, { tenantId }).select(jobs, eq(jobs.id, id));
  if (!j || (j.status !== "failed" && j.status !== "cancelled")) return false;
  await scoped(db, { tenantId }).update(jobs, { status: "queued", tries: 0, runAfter: new Date(), lastError: null }, eq(jobs.id, id));
  return true;
};

/** Only a queued job can be cancelled. */
export const cancelJob = async (db: Db, tenantId: string, id: string): Promise<boolean> => {
  const [j] = await scoped(db, { tenantId }).select(jobs, eq(jobs.id, id));
  if (!j || j.status !== "queued") return false;
  await scoped(db, { tenantId }).update(jobs, { status: "cancelled" }, and(eq(jobs.id, id), eq(jobs.status, "queued"))!);
  return true;
};

/**
 * Deletes this tenant's free samples and drafts older than the retention days. Purchased backdrops, and backdrops waiting for a payment,
 * are never touched. Files go first, then the row, so a failure leaves a row that the next run finds again.
 */
export const cleanupBackdrops = async (db: Db, tenantId: string, storage: TenantStorage, key: Buffer, now = new Date()): Promise<number> => {
  const { retentionDays } = await getOps(db, tenantId, key);
  if (retentionDays <= 0) return 0;
  const cutoff = new Date(now.getTime() - retentionDays * DAY);
  const old = (await scoped(db, { tenantId }).select(bsProjects, lte(bsProjects.createdAt, cutoff)).limit(100)).filter((p) => p.status === "draft" || p.status === "sample_ready");
  for (const p of old) {
    await storage.removeFolder(tenantId, `bs/${p.id}`);
    await scoped(db, { tenantId }).remove(workspaceLibrary, eq(workspaceLibrary.projectId, p.id));
    await scoped(db, { tenantId }).remove(shareLinks, eq(shareLinks.projectId, p.id));
    await scoped(db, { tenantId }).remove(bsProjects, and(eq(bsProjects.id, p.id), lte(bsProjects.createdAt, cutoff))!);
  }
  return old.length;
};

type Handlers = { storage: TenantStorage };

const run = async (db: Db, tenantId: string, type: JobType, key: Buffer, h: Handlers, now: Date): Promise<string> => {
  if (type === "cleanup_backdrops") return `Deleted ${await cleanupBackdrops(db, tenantId, h.storage, key, now)} old samples and drafts.`;
  throw new Error(`No handler for ${type}`);
};

export type RunSummary = { tenants: number; jobsRun: number; jobsFailed: number; webhooksTried: number; creditsGranted: number };

/**
 * One pass of the job runner (called by the cron address or "Run now"). Goes through the tenants one at a time and uses scoped() for
 * each: it retries due webhook deliveries, queues the daily cleanup where retention is on, and runs due jobs. One failing job never stops the rest.
 */
export const runJobs = async (db: Db, key: Buffer, h: Handlers, now = new Date()): Promise<RunSummary> => {
  const all = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.status, "active"));
  const sum: RunSummary = { tenants: all.length, jobsRun: 0, jobsFailed: 0, webhooksTried: 0, creditsGranted: 0 };
  for (const t of all) {
    sum.webhooksTried += await deliverDue(db, t.id, key, { now });
    sum.creditsGranted += await grantPlanCredits(db, t.id, now);
    const s = scoped(db, { tenantId: t.id });
    const { retentionDays } = await getOps(db, t.id, key);
    if (retentionDays > 0) {
      const recent = (await s.select(jobs, eq(jobs.type, "cleanup_backdrops")).orderBy(desc(jobs.createdAt)).limit(1))[0];
      if (!recent || now.getTime() - recent.createdAt.getTime() > DAY) await enqueueJob(db, t.id, "cleanup_backdrops", {}, now);
    }
    const due = await s.select(jobs, and(eq(jobs.status, "queued"), lte(jobs.runAfter, now))!).limit(20);
    for (const j of due) {
      // Claim it: only one runner can move a job from queued to running.
      const [claim] = await s.update(jobs, { status: "running", tries: j.tries + 1 }, and(eq(jobs.id, j.id), eq(jobs.status, "queued"))!);
      if (!claim || claim.affectedRows !== 1) continue;
      try {
        if (!isJobType(j.type)) throw new Error(`Unknown job type ${j.type}`);
        await run(db, t.id, j.type, key, h, now);
        await s.update(jobs, { status: "done", lastError: null }, eq(jobs.id, j.id));
        sum.jobsRun++;
      } catch (e) {
        const tries = j.tries + 1;
        const wait = BACKOFF_MINUTES[tries - 1];
        const message = (e instanceof Error ? e.message : "Job failed").slice(0, 190);
        await s.update(jobs, tries >= j.maxTries || wait === undefined ? { status: "failed", lastError: message } : { status: "queued", lastError: message, runAfter: new Date(now.getTime() + wait * 60_000) }, eq(jobs.id, j.id));
        sum.jobsFailed++;
      }
    }
  }
  return sum;
};
