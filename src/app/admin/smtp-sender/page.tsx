import { SmtpSenderForm } from "@/components/smtp-sender-form";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getEmailSettings, resolveSmtpWithSource, type EmailSource } from "@/core/email/settings";

const STATUS: Record<EmailSource, string> = {
  saved: "Email is on. The settings saved on this page are in use.",
  platform: "Email is on. The platform's saved settings are in use.",
  environment: "Email is on, using the SMTP_HOST settings of the server. Saving here replaces them.",
  none: "Email is off. Nothing is set up, so sign-up links and delivery emails cannot be sent.",
};

export default async function SmtpSenderPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const saved = await getEmailSettings(db, tenant.id, key);
  const { source } = await resolveSmtpWithSource(db, tenant.id, key);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">SMTP and sender</h1>
      <p role="status" className="max-w-xl text-sm text-neutral-600">{STATUS[source]}</p>
      <p className="max-w-xl text-sm text-neutral-600">
        Sign-up links and delivery emails are sent from this mailbox. For Gmail: host smtp.gmail.com, port 465, secure connection on, username and sender address both your Gmail address, and an app password (not your normal password).
      </p>
      <SmtpSenderForm
        values={{
          host: saved?.host ?? "",
          port: String(saved?.port ?? 465),
          secure: saved?.secure ?? true,
          user: saved?.user ?? "",
          hasPassword: Boolean(saved?.pass),
          fromName: saved?.fromName ?? "",
          fromAddress: saved?.fromAddress ?? "",
        }}
      />
    </div>
  );
}
