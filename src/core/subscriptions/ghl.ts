import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { plans, user } from "../db/schema.ts";
import { pushGhlEvent } from "../ghl/events.ts";
import { getUserPlan } from "./service.ts";

type Db = MySql2Database<Record<string, unknown>>;

/** After a customer's plan changed, tell GoHighLevel (new plan tag on, old plan tags off). Never throws. */
export const pushPlanToGhl = async (db: Db, args: { tenantId: string; userId: string; key: Buffer }) => {
  try {
    const [u] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, args.userId)).limit(1);
    if (!u) return;
    const mine = await getUserPlan(db, args.tenantId, args.userId);
    const all = await db.select({ key: plans.key }).from(plans);
    await pushGhlEvent(db, {
      tenantId: args.tenantId, moduleKey: "backscreen", email: u.email, name: u.name, key: args.key,
      event: { kind: "plan", planKey: mine.plan?.key ?? "free", otherPlanKeys: all.map((p) => p.key) },
    });
  } catch (e) {
    console.error("plan push to GHL failed", e instanceof Error ? e.message : e);
  }
};
