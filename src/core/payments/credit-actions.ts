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
import { getMoney } from "../settings/money-format.ts";
import { setTenantConfig } from "../config/tenant-config.ts";
import { addPack, changePack, CreditPackError, getCreditSettings, removePack, reorderPacks, type CreditBundle, type PackInput } from "./credit-packs.ts";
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

const PACK_PAGES = ["/admin/credits", "/admin/plans", "/pricing", "/app/credits"];

/** Loads the credit settings, applies one change to the packs, saves, and writes the audit entry. The currency is the site's, from Platform settings. */
const editPacks = async (action: string, change: (bundles: CreditBundle[], currency: string) => CreditBundle[]): Promise<void> => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const { currency } = await getMoney(db, tenant.id);
  const current = await getCreditSettings(db, tenant.id, key);
  await setTenantConfig(db, tenant.id, "credits", { ...current, currency, bundles: change(current.bundles, currency) }, key);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action, target: tenant.id });
  for (const path of PACK_PAGES) revalidatePath(path);
};

const packFields = (form: FormData): PackInput => ({ name: String(form.get("name") ?? ""), credits: String(form.get("credits") ?? ""), price: String(form.get("price") ?? "") });

const asState = (e: unknown): CreditState => {
  if (e instanceof CreditPackError) return { error: e.message };
  throw e;
};

/** Master adds a credit pack. */
export async function addPackAction(_p: CreditState, form: FormData): Promise<CreditState> {
  try {
    await editPacks("credits.pack.add", (b, c) => addPack(b, packFields(form), c));
  } catch (e) {
    return asState(e);
  }
  return { done: "Added." };
}

/** Master saves one credit pack. */
export async function savePackAction(packId: string, _p: CreditState, form: FormData): Promise<CreditState> {
  try {
    await editPacks("credits.pack.save", (b, c) => changePack(b, packId, packFields(form), c));
  } catch (e) {
    return asState(e);
  }
  return { done: "Saved." };
}

/** Master deletes one credit pack. Past orders keep their own record of what was bought. */
export async function deletePackAction(packId: string): Promise<CreditState> {
  try {
    await editPacks("credits.pack.delete", (b) => removePack(b, packId));
  } catch (e) {
    return asState(e);
  }
  return undefined;
}

/** Saves the order the Master dragged the packs into. It throws when the list no longer matches, so the page puts the old order back. */
export async function reorderPacksAction(ids: string[]): Promise<void> {
  await editPacks("credits.pack.reorder", (b) => reorderPacks(b, ids));
}

/** Master edits what a customer sees when paying by bank transfer. */
export async function saveManualInstructionsAction(_p: CreditState, form: FormData): Promise<CreditState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const current = await getCreditSettings(db, tenant.id, key);
  await setTenantConfig(db, tenant.id, "credits", { ...current, manualInstructions: String(form.get("manualInstructions") ?? "").slice(0, 1000) }, key);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "credits.instructions.save", target: tenant.id });
  for (const path of PACK_PAGES) revalidatePath(path);
  return { done: "Saved." };
}
