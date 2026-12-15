"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant, requireCustomer } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { plans, user } from "../db/schema.ts";
import { buildDeps } from "../../modules/backscreen/deps.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { pushPlanToGhl } from "./ghl.ts";
import { assignPlan, cancelSubscription } from "./service.ts";

export type SubState = { error?: string; done?: string } | undefined;

/** Master puts a customer on a plan by hand (for example after a bank transfer, or as a gift). */
export async function assignPlanAction(_p: SubState, form: FormData): Promise<SubState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const planId = String(form.get("planId") ?? "");
  const endText = String(form.get("endDate") ?? "").trim();
  const end = endText ? new Date(`${endText}T23:59:59Z`) : null;
  if (end && (Number.isNaN(end.getTime()) || end.getTime() < Date.now())) return { error: "The end date must be today or later." };
  if (end && end.getUTCFullYear() > 2037) return { error: "Pick an end date before 2038." };
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (!u) return { error: "No customer with that email." };
  try {
    await assignPlan(db, { tenantId: tenant.id, userId: u.id, planId, source: "manual", periodEnd: end });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not assign the plan." };
  }
  await pushPlanToGhl(db, { tenantId: tenant.id, userId: u.id, key: parseSecretsKey(process.env.SECRETS_KEY) });
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "subscription.assign", target: u.id, detail: { planId, end: endText || null } });
  revalidatePath("/admin/subscriptions");
  return { done: `${email} is now on that plan.` };
}

export async function cancelSubscriptionAction(subscriptionId: string): Promise<void> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  await cancelSubscription(getDb(), tenant.id, subscriptionId);
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "subscription.cancel", target: subscriptionId });
  revalidatePath("/admin/subscriptions");
}

/** A customer chooses a paid plan: card checkout when the tenant has Stripe on, otherwise the manual instructions. */
export async function startUpgradeAction(planId: string): Promise<void> {
  const { session, tenant, origin, db } = await requireCustomer();
  const [plan] = await db.select().from(plans).where(eq(plans.id, planId)).limit(1);
  if (!plan || plan.status !== "active" || plan.priceAmount <= 0) redirect("/app/plan");
  const online = await buildDeps(origin).onlineGateway?.(tenant.id);
  let url = `/app/plan?manual=${encodeURIComponent(plan.id)}`;
  if (online?.gateway.createSubscriptionCheckout) {
    try {
      const r = await online.gateway.createSubscriptionCheckout(
        {
          tenantId: tenant.id, userId: session.user.id, planId: plan.id, planName: plan.name, amount: plan.priceAmount, currency: plan.priceCurrency,
          interval: plan.billingInterval, customerEmail: session.user.email, successUrl: `${origin}/app/plan?upgraded=1`, cancelUrl: `${origin}/app/plan`,
        },
        online.config,
      );
      if (r.kind === "redirect") url = r.url;
    } catch {
      url = "/app/plan?error=checkout";
    }
  }
  redirect(url);
}
