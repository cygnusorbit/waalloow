"use server";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { user } from "../db/schema.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { CreditPackError, saveCreditSettings } from "./credit-packs.ts";
import { addCredits } from "./ledger.ts";

export type CreditState = { error?: string; done?: string } | undefined;

/** Master gives credits to a customer of this tenant. Every grant is in the ledger and the audit log. */
export async function grantCreditsAction(_p: CreditState, form: FormData): Promise<CreditState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const amount = Number(form.get("amount"));
  const note = String(form.get("note") ?? "").trim().slice(0, 100);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100000) return { error: "Amount must be a whole number from 1 to 100000." };
  const db = getDb();
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  if (!u) return { error: "No customer with that email." };
  await addCredits(db, { tenantId: tenant.id, userId: u.id, amount, reason: "admin_grant", refType: "admin", refId: session.user.id, idempotencyKey: `grant:${randomUUID()}` });
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "credits.grant", target: u.id, detail: { amount, note } });
  revalidatePath("/admin/credits");
  return { done: `Added ${amount} credits to ${email}.` };
}

/** Master edits the credit packs customers can buy at /app/credits. */
export async function saveCreditPacksAction(_p: CreditState, form: FormData): Promise<CreditState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await saveCreditSettings(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY), {
      currency: String(form.get("currency") ?? ""),
      bundlesText: String(form.get("bundles") ?? ""),
      manualInstructions: String(form.get("manualInstructions") ?? ""),
    });
  } catch (e) {
    if (e instanceof CreditPackError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "credits.packs.save", target: tenant.id });
  revalidatePath("/admin/credits");
  return { done: "Saved." };
}
