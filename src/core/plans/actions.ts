"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { getMoney } from "../settings/money-format.ts";
import { modules } from "../../registry.ts";
import { toMinorUnits } from "./price.ts";
import { parseInterval } from "./interval.ts";
import { CREDIT_MODULES, CREDIT_PERIODS, EXPIRE_KEY, creditKey, isCreditKey } from "./plan-credits.ts";
import { createPlan, deletePlan, PlanInUseError, parseUnlocks, reorderPlans, setEntitlements, updatePlan, type PlanStatus } from "./service.ts";

export type PlanState = { error?: string; saved?: boolean; canForce?: boolean } | undefined;

const audit = async (action: string, target: string) => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action, target });
};

export async function createPlanAction(_p: PlanState, form: FormData): Promise<PlanState> {
  await requireMaster();
  try {
    const id = await createPlan(getDb(), { key: String(form.get("key") ?? ""), name: String(form.get("name") ?? ""), billingInterval: parseInterval(form.get("interval")) });
    await audit("plan.create", id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create the plan." };
  }
  revalidatePath("/admin/plans");
  return { saved: true };
}

export async function savePlanAction(planId: string, _p: PlanState, form: FormData): Promise<PlanState> {
  await requireMaster();
  try {
    const db = getDb();
    const { tenant } = await getRequestTenant();
    // One currency for the whole site: the plan takes it from Platform settings > General, never from this form.
    const { currency } = await getMoney(db, tenant.id);
    await updatePlan(db, planId, {
      name: String(form.get("name") ?? ""),
      status: String(form.get("status") ?? "active") as PlanStatus,
      priceAmount: toMinorUnits(String(form.get("price") ?? "0") || "0", currency),
      priceCurrency: currency,
      billingInterval: parseInterval(form.get("interval")),
    });
    const rows = parseUnlocks(String(form.get("unlocks") ?? "[]"), modules.map((m) => m.key)).filter((r) => !isCreditKey(r.key));
    // Credits for any module, then one set per module: Total credits, Refill every and Credits expire after (days).
    for (const scope of ["", ...CREDIT_MODULES]) {
      const suffix = scope ? `:${scope}` : "";
      const label = scope ? `${modules.find((m) => m.key === scope)?.name ?? scope} ` : "";
      const total = String(form.get(`creditsTotal${suffix}`) ?? "").trim();
      const days = String(form.get(`creditsExpire${suffix}`) ?? "").trim();
      if (days !== "" && !/^\d{1,5}$/.test(days)) throw new Error(`${label}credits expire after must be a whole number of days.`);
      if (total !== "") {
        if (!/^\d{1,9}$/.test(total)) throw new Error(`${label}total credits must be a whole number.`);
        const refill = CREDIT_PERIODS.find((c) => c.refill === String(form.get(`creditsRefill${suffix}`) ?? "never"));
        if (!refill) throw new Error("Refill every must be Never, Every week, Every month or Every year.");
        if (Number(total) > 0) {
          rows.push({ key: creditKey(refill.key, scope), limitValue: Number(total) });
          if (Number(days) > 0) rows.push({ key: creditKey(EXPIRE_KEY, scope), limitValue: Number(days) });
        }
      }
    }
    await setEntitlements(db, planId, rows);
    await audit("plan.save", planId);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save the plan." };
  }
  revalidatePath("/admin/plans");
  return { saved: true };
}

/** Deletes a plan. When customers still use it, returns the reason with canForce; calling again with force removes their plan rows and they fall back to Free. */
export async function deletePlanAction(planId: string, force = false): Promise<PlanState> {
  await requireMaster();
  try {
    await deletePlan(getDb(), planId, { force });
    await audit(force ? "plan.delete.force" : "plan.delete", planId);
  } catch (e) {
    if (e instanceof PlanInUseError) return { error: e.message, canForce: true };
    return { error: e instanceof Error ? e.message : "Could not delete the plan." };
  }
  revalidatePath("/admin/plans");
  return { saved: true };
}

/** Saves the order the Master dragged the plans into. It throws when the list no longer matches the plans, so the page puts the old order back. */
export async function reorderPlansAction(ids: string[]): Promise<void> {
  await requireMaster();
  await reorderPlans(getDb(), ids);
  await audit("plan.reorder", "plans");
  revalidatePath("/admin/plans");
}
