"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";
import { AiSettingsError, saveAiSettings, validateAiSettings } from "./usage.ts";
import { AI_VENDORS, applyVendorKeyChanges, availableImageProviders, getVendorKeys, saveVendorKeys, VendorKeyError, type AiVendor, type VendorKeyChange } from "./vendor-keys.ts";
import "./mock-provider.ts";
import { registerProvidersFromEnv } from "./providers-env.ts";

export type AiFormState = { error?: string; saved?: boolean } | undefined;
const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** Master saves the active image provider, what each AI call costs, and the monthly budget. */
export async function saveAiSettingsAction(_p: AiFormState, form: FormData): Promise<AiFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  registerProvidersFromEnv();
  try {
    const currency = (await getGeneralSettings(db, tenant.id)).currency || "USD";
    const s = validateAiSettings(
      { provider: text(form, "provider"), image: text(form, "image"), loop: text(form, "loop"), assistant: text(form, "assistant"), monthlyBudget: text(form, "monthlyBudget") },
      currency,
      await availableImageProviders(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY)),
    );
    await saveAiSettings(db, tenant.id, s, parseSecretsKey(process.env.SECRETS_KEY));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "ai.settings.save", target: tenant.id, detail: { provider: s.provider || "(server setting)", costs: s.costs, monthlyBudget: s.monthlyBudget } });
  } catch (e) {
    if (e instanceof AiSettingsError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/ai-providers");
  return { saved: true };
}

/** Master saves or removes the keys for the AI vendors. A blank box keeps the saved key. The keys are stored encrypted and never shown again. */
export async function saveVendorKeysAction(_p: AiFormState, form: FormData): Promise<AiFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const secretsKey = parseSecretsKey(process.env.SECRETS_KEY);
  try {
    const changes: Partial<Record<AiVendor, VendorKeyChange>> = {};
    for (const v of AI_VENDORS) changes[v] = form.get(`remove_${v}`) === "on" ? "remove" : text(form, `key_${v}`);
    const current = await getVendorKeys(db, tenant.id, secretsKey);
    const next = applyVendorKeyChanges(current, changes);
    await saveVendorKeys(db, tenant.id, next, secretsKey);
    // The audit entry names which vendors changed, never a key.
    const changed = AI_VENDORS.filter((v) => current[v] !== next[v]);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "ai.keys.save", target: tenant.id, detail: { changed } });
  } catch (e) {
    if (e instanceof VendorKeyError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/ai-providers");
  return { saved: true };
}
