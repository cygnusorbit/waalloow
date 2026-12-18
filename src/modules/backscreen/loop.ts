import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { AiBudgetError, assertAiBudget, metered } from "../../core/ai/usage.ts";
import { writeAudit } from "../../core/audit/log.ts";
import { creditLedger } from "../../core/db/schema.ts";
import { DEFAULT_LOOP_CREDIT_COST, getCreditCost } from "../../core/payments/credit-costs.ts";
import { addCredits, getBalance, InsufficientCreditsError, spendCredits } from "../../core/payments/ledger.ts";
import { isFlagOn } from "../../core/ops/ops.ts";
import { BackscreenError, getOwnedProject, loadFinalImage, type Deps } from "./service.ts";

/** What a loop video costs when the Master has not changed it (Credits page, "Credit costs"). The charge reads the saved cost. */
export const LOOP_CREDIT_COST = DEFAULT_LOOP_CREDIT_COST;
export const LOOP_ACTION = "backscreen.loop";
export const LOOP_SECONDS = 4;

const loopKey = (projectId: string) => `bs/${projectId}/loop.mp4`;

export const hasLoop = (deps: Deps, tenantId: string, projectId: string) => deps.storage.exists(tenantId, loopKey(projectId));

/** The loop belongs to a purchased backdrop and its owner. */
export const readLoop = async (deps: Deps, args: { tenantId: string; userId: string; projectId: string }) => {
  const p = await getOwnedProject(deps.db, args.tenantId, args.userId, args.projectId);
  if (p.status !== "purchased") throw new BackscreenError("not_purchased", "Buy this backdrop first.");
  const data = await deps.storage.get(args.tenantId, loopKey(p.id));
  if (!data) throw new BackscreenError("not_found", "No loop video yet.");
  return { data, filename: `${p.brandName.replace(/[^A-Za-z0-9._-]+/g, "-")}-loop.mp4` };
};

/**
 * Makes a loop for a purchased backdrop and charges credits once. If the video tool fails the
 * credits are given back, so a customer never pays for nothing.
 */
export const createLoop = async (deps: Deps, args: { tenantId: string; userId: string; projectId: string }): Promise<void> => {
  const { db, storage } = deps;
  const p = await getOwnedProject(db, args.tenantId, args.userId, args.projectId);
  if (p.status !== "purchased") throw new BackscreenError("not_purchased", "Buy this backdrop before adding a loop.");
  if (!deps.loop || !(await isFlagOn(db, args.tenantId, "loop_videos", deps.secretsKey))) throw new BackscreenError("invalid_input", "Loop videos are not switched on yet.");
  if (await hasLoop(deps, args.tenantId, p.id)) return;

  const refunds = (
    await db.select({ n: count() }).from(creditLedger).where(and(eq(creditLedger.tenantId, args.tenantId), eq(creditLedger.refType, "loop-refund"), eq(creditLedger.refId, p.id)))
  )[0]?.n ?? 0;
  try {
    await assertAiBudget(db, args.tenantId, "loop", deps.secretsKey);
  } catch (e) {
    if (e instanceof AiBudgetError) throw new BackscreenError("limit", e.message);
    throw e;
  }
  const cost = await getCreditCost(db, args.tenantId, deps.secretsKey, LOOP_ACTION);
  const entry = { tenantId: args.tenantId, userId: args.userId, reason: "loop_video", refType: "loop", refId: p.id, module: "backscreen" };
  try {
    const spent = await spendCredits(db, { ...entry, amount: cost, idempotencyKey: `loop:${p.id}:${refunds}` });
    if (!spent.applied) throw new BackscreenError("limit", "A loop is already being made for this backdrop.");
  } catch (e) {
    if (e instanceof InsufficientCreditsError) throw new BackscreenError("limit", `A loop costs ${cost} credits and you have ${await getBalance(db, args.tenantId, args.userId)}.`);
    throw e;
  }

  try {
    const image = await loadFinalImage(deps, args.tenantId, p.id);
    if (!image) throw new Error("The full-quality backdrop is missing.");
    const loop = deps.loop;
    const video = await metered(db, { tenantId: args.tenantId, module: "backscreen", action: "loop", provider: loop.key, key: deps.secretsKey }, () => loop.generateLoop({ image, brandName: p.brandName, seconds: LOOP_SECONDS }));
    await storage.put(args.tenantId, loopKey(p.id), video);
  } catch {
    await addCredits(db, { tenantId: args.tenantId, userId: args.userId, reason: "loop_refund", refType: "loop-refund", refId: p.id, amount: cost, idempotencyKey: `loop-refund:${p.id}:${randomUUID()}` });
    await writeAudit(db, args.tenantId, { actorId: args.userId, action: "loop.failed", target: p.id });
    throw new BackscreenError("limit", "We could not make the loop this time. Your credits were returned. Please try again later.");
  }
  await writeAudit(db, args.tenantId, { actorId: args.userId, action: "loop.create", target: p.id });
};
