"use server";
import { redirect } from "next/navigation";
import { requireCustomer } from "@/core/auth/request-context";
import { CreditPackError, startCreditPurchase } from "@/core/payments/credit-packs";
import { buildDeps } from "@/modules/backscreen/deps";

export async function buyCreditsAction(bundleId: string): Promise<void> {
  const { session, tenant, origin } = await requireCustomer();
  let to = "/app/credits?error=1";
  try {
    const r = await startCreditPurchase(buildDeps(origin), { tenantId: tenant.id, userId: session.user.id, bundleId });
    to = r.redirectUrl ?? `/app/credits?order=${r.orderId}`;
  } catch (e) {
    if (!(e instanceof CreditPackError)) throw e;
  }
  redirect(to);
}
