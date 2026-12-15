"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getGatewaySettings, saveGatewaySettings } from "./settings.ts";

export type SettingsState = { error?: string; saved?: boolean } | undefined;

/** Keys left blank keep their saved value, so a secret never has to be shown again. */
export async function saveStripeAction(_p: SettingsState, form: FormData): Promise<SettingsState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const db = getDb();
  const current = await getGatewaySettings(db, tenant.id, "stripe", key);
  const secretKey = String(form.get("secretKey") ?? "").trim() || (current?.config.secretKey as string | undefined) || "";
  const webhookSecret = String(form.get("webhookSecret") ?? "").trim() || (current?.config.webhookSecret as string | undefined) || "";
  const enabled = form.get("enabled") === "on";
  if (enabled && (!secretKey.startsWith("sk_") && !secretKey.startsWith("rk_"))) return { error: "Enter a Stripe secret key (starts with sk_ or rk_)." };
  if (enabled && !webhookSecret.startsWith("whsec_")) return { error: "Enter the webhook signing secret (starts with whsec_)." };
  const mode = secretKey.startsWith("sk_live") || secretKey.startsWith("rk_live") ? "live" : "test";
  await saveGatewaySettings(db, tenant.id, "stripe", { enabled, mode, config: { secretKey, webhookSecret } }, key);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "payments.stripe.save", detail: { enabled, mode } });
  revalidatePath("/admin/payments");
  return { saved: true };
}
