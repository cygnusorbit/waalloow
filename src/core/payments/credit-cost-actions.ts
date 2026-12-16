"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";
import { CREDIT_ACTIONS, CreditCostError, saveCreditCosts, validateCreditCosts } from "./credit-costs.ts";
import { PricingError, savePricing, validatePricing } from "./pricing.ts";

export type CreditCostState = { error?: string; saved?: boolean } | undefined;

/** Master sets what each action costs in credits, what each use costs us, the target margin and which tools are on. Saved per tenant and audit-logged. */
export async function saveCreditCostsAction(_p: CreditCostState, form: FormData): Promise<CreditCostState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const costs = validateCreditCosts(Object.fromEntries(CREDIT_ACTIONS.map((a) => [a.key, String(form.get(a.key) ?? "")])));
    const currency = (await getGeneralSettings(db, tenant.id)).currency || "USD";
    const pricing = validatePricing({
      vendor: Object.fromEntries(CREDIT_ACTIONS.map((a) => [a.key, String(form.get(`vendor:${a.key}`) ?? "")])),
      margin: String(form.get("margin") ?? ""),
      on: CREDIT_ACTIONS.filter((a) => form.get(`on:${a.key}`) === "on").map((a) => a.key),
    }, currency);
    const key = parseSecretsKey(process.env.SECRETS_KEY);
    await saveCreditCosts(db, tenant.id, costs, key);
    await savePricing(db, tenant.id, pricing, key);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "credits.costs.save", target: "credit-costs", detail: { costs, vendorCosts: pricing.vendorCosts, targetMarginPct: pricing.targetMarginPct, off: pricing.off } });
  } catch (e) {
    if (e instanceof CreditCostError || e instanceof PricingError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/credits");
  return { saved: true };
}
