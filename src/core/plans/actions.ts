"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { modules } from "../../registry.ts";
import { toMinorUnits } from "./price.ts";
import { createPlan, movePlan, parseEntitlements, setEntitlements, updatePlan, type PlanStatus } from "./service.ts";

export type PlanState = { error?: string; saved?: boolean } | undefined;

const audit = async (action: string, target: string) => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action, target });
};

export async function createPlanAction(_p: PlanState, form: FormData): Promise<PlanState> {
  await requireMaster();
  try {
    const id = await createPlan(getDb(), { key: String(form.get("key") ?? ""), name: String(form.get("name") ?? "") });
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
    const currency = String(form.get("currency") ?? "USD");
    await updatePlan(db, planId, {
      name: String(form.get("name") ?? ""),
      status: String(form.get("status") ?? "active") as PlanStatus,
      priceAmount: toMinorUnits(String(form.get("price") ?? "0") || "0", currency),
      priceCurrency: currency,
      billingInterval: String(form.get("interval") ?? "month") as "month" | "year",
    });
    await setEntitlements(db, planId, parseEntitlements(String(form.get("entitlements") ?? ""), modules.map((m) => m.key)));
    await audit("plan.save", planId);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save the plan." };
  }
  revalidatePath("/admin/plans");
  return { saved: true };
}

export async function movePlanAction(planId: string, delta: -1 | 1): Promise<void> {
  await requireMaster();
  await movePlan(getDb(), planId, delta);
  await audit("plan.reorder", planId);
  revalidatePath("/admin/plans");
}
