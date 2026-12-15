"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getGoogleSettings, revokeGoogleToken, saveGoogleSettings } from "./google.ts";

export type GoogleClientState = { error?: string; saved?: boolean } | undefined;

const valid = (v: string) => v.length > 0 && v.length <= 255 && !/\s/.test(v);

/** Saves the Google Cloud OAuth client. A blank secret keeps the saved one. A new Client ID drops an existing connection. */
export async function saveGoogleClientAction(_p: GoogleClientState, form: FormData): Promise<GoogleClientState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const db = getDb();
  const clientId = String(form.get("clientId") ?? "").trim();
  if (!valid(clientId)) return { error: "Enter the Client ID from Google Cloud." };
  const current = await getGoogleSettings(db, tenant.id, key);
  const clientSecret = String(form.get("clientSecret") ?? "").trim() || current?.clientSecret || "";
  if (!clientSecret) return { error: "Enter the Client secret from Google Cloud." };
  if (!valid(clientSecret)) return { error: "The Client secret is not valid." };
  const sameApp = current?.clientId === clientId;
  await saveGoogleSettings(db, tenant.id, { clientId, clientSecret, refreshToken: sameApp ? current.refreshToken : "", address: sameApp ? current.address : "" }, key);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "email.google.client", target: "gmail", detail: { keptConnection: sameApp && Boolean(current?.refreshToken) } });
  revalidatePath("/admin/smtp-sender");
  return { saved: true };
}

/** Forgets the Gmail connection here, and asks Google to drop the permission (a failure is logged, the local connection is removed anyway). */
export async function disconnectGmailAction(): Promise<void> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const db = getDb();
  const current = await getGoogleSettings(db, tenant.id, key);
  if (!current) return;
  if (current.refreshToken) {
    try {
      await revokeGoogleToken(current.refreshToken);
    } catch (e) {
      console.error("[email] Gmail permission could not be revoked at Google:", e instanceof Error ? e.message : e);
    }
  }
  await saveGoogleSettings(db, tenant.id, { ...current, refreshToken: "", address: "" }, key);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "email.google.disconnect", target: "gmail", detail: { address: current.address } });
  revalidatePath("/admin/smtp-sender");
}
