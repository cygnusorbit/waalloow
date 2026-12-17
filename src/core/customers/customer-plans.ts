import { intervalName } from "../plans/interval.ts";
import { isLive } from "../plans/plan-credits.ts";

export const FREE_KEY = "free";

type Sub = { userId: string; planId: string; status: string; graceUntil: Date | null; currentPeriodEnd: Date | null; createdAt: Date };
type PlanLite = { id: string; key: string; name: string; priceAmount: number; billingInterval: string };

/** The plan a customer is on today, in words for the list. billing is empty for a free plan. */
export type CurrentPlan = { key: string; name: string; billing: string | null; paid: boolean };

/** What a customer without a live plan gets: the plan with the key "free" when it exists. */
export const freePlanOf = (plans: { key: string; name: string }[]): CurrentPlan => ({ key: FREE_KEY, name: plans.find((p) => p.key === FREE_KEY)?.name ?? "Free", billing: null, paid: false });

/** The live plan of every customer who has one. Where a customer has several, the newest one counts. */
export const currentPlans = (subs: Sub[], plans: PlanLite[], now = new Date()): Map<string, CurrentPlan> => {
  const byId = new Map(plans.map((p) => [p.id, p]));
  const best = new Map<string, { sub: Sub; plan: PlanLite }>();
  for (const sub of subs) {
    if (!isLive(sub, now)) continue;
    const plan = byId.get(sub.planId);
    if (!plan) continue;
    const prev = best.get(sub.userId);
    if (!prev || sub.createdAt.getTime() > prev.sub.createdAt.getTime()) best.set(sub.userId, { sub, plan });
  }
  return new Map([...best].map(([userId, { plan }]) => {
    const paid = plan.key !== FREE_KEY && plan.priceAmount > 0;
    return [userId, { key: plan.key, name: plan.name, billing: paid ? intervalName(plan.billingInterval) : null, paid }];
  }));
};
