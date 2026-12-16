import Link from "next/link";
import { OperationsForm } from "@/components/ops-forms";
import { CaptchaForm, GeneralForm, LegalForm, LimitsForm } from "@/components/platform-settings-forms";
import { getOps } from "@/core/ops/ops";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getCaptchaSettings } from "@/core/settings/captcha";
import { getLimits } from "@/core/settings/limits";
import { getGeneralSettings, getLegalSettings, listDomains } from "@/core/settings/platform-settings";

const OTHER = [
  ["SMTP and sender", "/admin/smtp-sender", "Email: the mailbox that sends sign-up links and delivery emails."],
  ["Payments", "/admin/payments", "Billing: Stripe and payment settings."],
  ["Themes", "/admin/themes", "Appearance: the colours of the site."],
  ["GoHighLevel", "/admin/ghl", "Connection to GoHighLevel."],
  ["Menu and module order", "/admin/menu-order", "The order of the menus."],
  ["Security", "/admin/security", "Two-factor sign-in for the Master account."],
] as const;

export default async function PlatformSettingsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const [general, legal, limits, captcha, domains] = await Promise.all([
    getGeneralSettings(db, tenant.id),
    getLegalSettings(db, tenant.id),
    getLimits(db, tenant.id, key),
    getCaptchaSettings(db, tenant.id, key),
    listDomains(db, tenant.id),
  ]);
  const ops = await getOps(db, tenant.id, key);
  const h2 = "text-lg font-semibold";
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Platform settings</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Settings for the whole platform. Only the Master can change them, and every save is in the audit log.</p>
      </div>

      <section className="space-y-3">
        <h2 className={h2}>General</h2>
        <p className="text-sm text-neutral-600">Addresses that open this site: {domains.length ? domains.map((d) => `${d.host}${d.verified ? "" : " (not verified)"}`).join(", ") : "none listed"}.</p>
        <GeneralForm values={general} />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Legal and consent text</h2>
        <LegalForm values={legal} />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Security</h2>
        <p className="max-w-xl text-sm text-neutral-600">Limits on sign-up emails and website scans. They count in the database, so they survive restarts.</p>
        <LimitsForm values={limits} />
        <h3 className="pt-4 font-medium">CAPTCHA</h3>
        <p className="max-w-xl text-sm text-neutral-600">The keys are stored encrypted. CAPTCHA is not switched on yet: it will be checked at the sign-up email step once the final domain is chosen, because the keys are tied to the site address.</p>
        <CaptchaForm provider={captcha?.provider ?? "none"} siteKey={captcha?.siteKey ?? ""} hasSecret={Boolean(captcha?.secretKey)} />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Storage, retention and free tries</h2>
        <p className="max-w-xl text-sm text-neutral-600">Files are kept on the server&apos;s disk (the folder set by STORAGE_DIR). It is not changed here.</p>
        <OperationsForm retentionDays={ops.retentionDays} freeTries={ops.freeTries} />
      </section>

      <section className="space-y-3">
        <h2 className={h2}>Other settings</h2>
        <ul className="max-w-xl space-y-2 text-sm">
          {OTHER.map(([name, href, what]) => (
            <li key={href}><Link href={href} className="font-medium underline">{name}</Link> <span className="text-neutral-600">{what}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
