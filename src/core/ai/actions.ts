"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getGeneralSettings } from "../settings/platform-settings.ts";
import { listImageProviders } from "./image-provider.ts";
import { AiSettingsError, saveAiSettings, validateAiSettings } from "./usage.ts";
import "./mock-provider.ts";
import { registerMcpProviderFromEnv } from "./mcp-provider.ts";

export type AiFormState = { error?: string; saved?: boolean } | undefined;
const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** Master saves the active image provider, what each AI call costs, and the monthly budget. */
export async function saveAiSettingsAction(_p: AiFormState, form: FormData): Promise<AiFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  registerMcpProviderFromEnv();
  try {
    const currency = (await getGeneralSettings(db, tenant.id)).currency || "USD";
    const s = validateAiSettings(
      { provider: text(form, "provider"), image: text(form, "image"), loop: text(form, "loop"), assistant: text(form, "assistant"), monthlyBudget: text(form, "monthlyBudget") },
      currency,
      listImageProviders(),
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
