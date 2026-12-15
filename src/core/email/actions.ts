"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { getEmailSettings, saveEmailSettings, sendTestEmail, toSmtpConfig, validateEmailInput } from "./settings.ts";

export type EmailState = { error?: string; saved?: boolean; test?: { ok: boolean; message: string } } | undefined;

/** Saves the mailbox for this site. A blank password keeps the saved one. Optionally sends a test email to the Master. */
export async function saveEmailSettingsAction(_p: EmailState, form: FormData): Promise<EmailState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const db = getDb();
  const text = (name: string) => String(form.get(name) ?? "");

  let input: ReturnType<typeof validateEmailInput>;
  try {
    input = validateEmailInput({ host: text("host"), port: text("port"), user: text("user"), fromName: text("fromName"), fromAddress: text("fromAddress") });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Check the fields and try again." };
  }
  const current = await getEmailSettings(db, tenant.id, key);
  const pass = text("pass").trim() || current?.pass || "";
  if (input.user && !pass) return { error: "Enter the password for this username." };

  const settings = { ...input, secure: form.get("secure") === "on", pass };
  await saveEmailSettings(db, tenant.id, settings, key);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "email.save", target: "smtp", detail: { host: settings.host, port: settings.port, secure: settings.secure } });
  revalidatePath("/admin/smtp-sender");

  if (form.get("test") === "on") return { saved: true, test: await sendTestEmail(toSmtpConfig(settings), session.user.email) };
  return { saved: true };
}
