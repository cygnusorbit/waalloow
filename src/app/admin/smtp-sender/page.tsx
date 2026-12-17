import { DomainCheckForm } from "@/components/email-admin-forms";
import { GmailConnectForm } from "@/components/gmail-connect-form";
import { SmtpSenderForm } from "@/components/smtp-sender-form";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGoogleSettings, oauthRedirectUri } from "@/core/email/google";
import { getEmailSettings, resolveMailerWithSource, type EmailSource } from "@/core/email/settings";
import { PageHeader } from "@/components/ui/page-header";

const STATUS: Record<EmailSource, string> = {
  google: "Email is on. Sending through the Gmail account connected on this page.",
  "platform-google": "Email is on. Sending through the Gmail account connected for the platform.",
  saved: "Email is on. The settings saved on this page are in use.",
  platform: "Email is on. The platform's saved settings are in use.",
  environment: "Email is on, using the SMTP_HOST settings of the server. Saving here replaces them.",
  none: "Email is off. Nothing is set up, so sign-up links and delivery emails cannot be sent.",
};

const GMAIL_MESSAGE: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Gmail is connected and a test email was sent to you. Check the inbox, and the spam folder." },
  "connected-test-failed": { ok: false, text: "Gmail is connected, but the test email failed. The server log has the reason." },
  denied: { ok: false, text: "The Google sign-in was cancelled. Nothing changed." },
  state: { ok: false, text: "The sign-in link expired or did not match. Click Connect to Gmail again." },
  failed: { ok: false, text: "Google did not accept the sign-in. Check the Client ID, the Client secret and the redirect address, then try again." },
  missing: { ok: false, text: "Save the Client ID and Client secret first." },
};

export default async function SmtpSenderPage({ searchParams }: { searchParams: Promise<{ gmail?: string }> }) {
  await requireMaster();
  const { tenant, origin } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const q = await searchParams;
  const saved = await getEmailSettings(db, tenant.id, key);
  const google = await getGoogleSettings(db, tenant.id, key);
  const { source } = await resolveMailerWithSource(db, tenant.id, key);
  const message = q.gmail ? GMAIL_MESSAGE[q.gmail] : undefined;
  return (
    <div className="space-y-4">
      <PageHeader title="SMTP and sender" />
      <p role="status" className="max-w-xl text-sm text-neutral-600">{STATUS[source]}</p>
      <p className="max-w-xl text-sm text-neutral-600">
        Sign-up links and delivery emails are sent from this mailbox. For Gmail: host smtp.gmail.com, port 465, secure connection on, username and sender address both your Gmail address, and an app password (not your normal password). Or use Connect to Gmail below.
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
      <h2 className="pt-4 text-lg font-semibold">Check domain</h2>
      <p className="max-w-xl text-sm text-neutral-600">Looks up the SPF, DKIM and DMARC records of your sending domain. These records help your email reach the inbox instead of spam. Nothing is changed.</p>
      <DomainCheckForm domain={(saved?.fromAddress ?? google?.address ?? "").split("@")[1] ?? ""} />
      <h2 className="pt-4 text-lg font-semibold">Connect to Gmail</h2>
      {message ? <p role={message.ok ? "status" : "alert"} className={`text-[0.9375rem] ${message.ok ? "text-success-ink" : "text-danger-ink"}`}>{message.text}</p> : null}
      <GmailConnectForm clientId={google?.clientId ?? ""} hasSecret={Boolean(google?.clientSecret)} address={google?.address ?? ""} redirectUri={oauthRedirectUri(origin)} />
    </div>
  );
}
