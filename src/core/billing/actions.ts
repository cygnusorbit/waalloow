"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant, requireCustomer } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { and, eq } from "drizzle-orm";
import { userSubscriptions } from "../db/schema.ts";
import { buildDeps } from "../../modules/backscreen/deps.ts";
import { getMoney } from "../settings/money-format.ts";
import { CouponError, createCoupon, deleteCoupon, setCouponActive, validateCoupon } from "./coupons.ts";
import { BillingSettingsError, saveBillingSettings, validateGraceDays } from "./settings.ts";

export type BillingState = { error?: string; done?: string } | undefined;

/** Master adds a discount code. */
export async function createCouponAction(_p: BillingState, form: FormData): Promise<BillingState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const input = validateCoupon({
      code: String(form.get("code") ?? ""), kind: String(form.get("kind") ?? "") as "percent" | "fixed", value: String(form.get("value") ?? ""),
      currency: (await getMoney(db, tenant.id)).currency, maxUses: String(form.get("maxUses") ?? ""), expires: String(form.get("expires") ?? ""),
    });
    await createCoupon(db, tenant.id, input);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "coupon.create", target: input.code, detail: { kind: input.kind, value: input.value } });
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/coupons");
  return { done: "Coupon added." };
}

export async function setCouponActiveAction(id: string, active: boolean): Promise<void> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  await setCouponActive(getDb(), tenant.id, id, active);
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: active ? "coupon.on" : "coupon.off", target: id });
  revalidatePath("/admin/coupons");
}

/** Master deletes a coupon that nobody has used. A used coupon is refused with the reason. */
export async function deleteCouponAction(id: string): Promise<BillingState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await deleteCoupon(db, tenant.id, id);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "coupon.delete", target: id });
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/coupons");
  return undefined;
}

/** Master sets how many days a customer keeps their plan after a failed renewal. */
export async function saveGraceDaysAction(_p: BillingState, form: FormData): Promise<BillingState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const graceDays = validateGraceDays(String(form.get("graceDays") ?? ""));
    await saveBillingSettings(db, tenant.id, { graceDays }, parseSecretsKey(process.env.SECRETS_KEY));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "billing.grace.save", target: tenant.id, detail: { graceDays } });
  } catch (e) {
    if (e instanceof BillingSettingsError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/payments");
  return { done: "Saved." };
}

/** A customer opens the card-management page of the payment provider (Stripe). */
export async function openPaymentMethodAction(): Promise<void> {
  const { session, tenant, origin, db } = await requireCustomer();
  const online = await buildDeps(origin).onlineGateway?.(tenant.id);
  const [sub] = await db
    .select({ customerRef: userSubscriptions.customerRef })
    .from(userSubscriptions)
    .where(and(eq(userSubscriptions.tenantId, tenant.id), eq(userSubscriptions.userId, session.user.id), eq(userSubscriptions.source, "stripe")));
  let to = "/app/payment-method?error=1";
  if (online?.gateway.createPortalSession && sub?.customerRef) {
    try {
      to = (await online.gateway.createPortalSession(sub.customerRef, `${origin}/app/payment-method`, online.config)).url;
    } catch {
      to = "/app/payment-method?error=1";
    }
  }
  redirect(to);
}
