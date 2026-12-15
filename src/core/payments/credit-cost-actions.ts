"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { CREDIT_ACTIONS, CreditCostError, saveCreditCosts, validateCreditCosts } from "./credit-costs.ts";

export type CreditCostState = { error?: string; saved?: boolean } | undefined;

/** Master sets what each action costs in credits. Saved per tenant and audit-logged. */
export async function saveCreditCostsAction(_p: CreditCostState, form: FormData): Promise<CreditCostState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const costs = validateCreditCosts(Object.fromEntries(CREDIT_ACTIONS.map((a) => [a.key, String(form.get(a.key) ?? "")])));
    await saveCreditCosts(db, tenant.id, costs, parseSecretsKey(process.env.SECRETS_KEY));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "credits.costs.save", target: "credit-costs", detail: costs });
  } catch (e) {
    if (e instanceof CreditCostError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/credits");
  return { saved: true };
}
