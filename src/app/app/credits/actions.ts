"use server";
import { redirect } from "next/navigation";
import { requireCustomer } from "@/core/auth/request-context";
import { CouponError } from "@/core/billing/coupons";
import { CreditPackError, startCreditPurchase } from "@/core/payments/credit-packs";
import { buildDeps } from "@/modules/backscreen/deps";

export async function buyCreditsAction(bundleId: string, form: FormData): Promise<void> {
  const { session, tenant, origin } = await requireCustomer();
  let to = "/app/credits?error=1";
  try {
    const r = await startCreditPurchase(buildDeps(origin), { tenantId: tenant.id, userId: session.user.id, bundleId, couponCode: String(form.get("coupon") ?? "") });
    to = r.redirectUrl ?? `/app/credits?order=${r.orderId}`;
  } catch (e) {
    if (e instanceof CouponError) to = `/app/credits?coupon=${encodeURIComponent(e.message)}`;
    else if (!(e instanceof CreditPackError)) throw e;
  }
  redirect(to);
}
