import Link from "next/link";
import { StoragePanel } from "@/components/admin-panels/storage-panel";
import { CaptchaForm, GeneralForm, LegalForm, LimitsForm } from "@/components/platform-settings-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getCaptchaSettings } from "@/core/settings/captcha";
import { getLimits } from "@/core/settings/limits";
import { countryOptions, currencyOptions, languageOptions, timezoneOptions } from "@/core/settings/options";
import { getGeneralSettings, getLegalSettings, listDomains } from "@/core/settings/platform-settings";
import { getMoneyFormat } from "@/core/settings/money-format";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";

const OTHER = [
  ["SMTP and sender", "/admin/smtp-sender", "Email: the mailbox that sends sign-up links and delivery emails."],
  ["Payments", "/admin/payments", "Billing: Stripe and payment settings."],
  ["Themes", "/admin/themes", "Appearance: the colours of the site."],
  ["GoHighLevel", "/admin/ghl", "Connection to GoHighLevel."],
  ["Menu and module order", "/admin/menu-order", "The order of the menus."],
  ["Security", "/admin/security", "Two-factor sign-in for the Master account."],
] as const;

const TABS = [
  { key: "general", label: "General" },
  { key: "legal", label: "Legal and consent text" },
  { key: "security", label: "Security" },
  { key: "storage", label: "Storage, retention and free tries" },
  { key: "other", label: "Other settings" },
] as const;

export default async function PlatformSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireMaster();
  const { tab: requested } = await searchParams;
  const tab = TABS.find((t) => t.key === requested)?.key ?? "general";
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
  const money = await getMoneyFormat(db, tenant.id);
  const addresses = `Addresses that open this site: ${domains.length ? domains.map((d) => `${d.host}${d.verified ? "" : " (not verified)"}`).join(", ") : "none listed"}.`;
  return (
    <div className="space-y-6">
      <PageHeader title="Platform settings" description="Settings for the whole platform. Only the Master can change them, and every save is in the audit log." />
      <Tabs label="Platform settings sections" items={TABS.map((t) => ({ label: t.label, href: `/admin/platform-settings?tab=${t.key}`, active: t.key === tab }))} />

      {tab === "general" ? (
        <GeneralForm values={general} money={money} subtitle={addresses} options={{ countries: countryOptions(), currencies: currencyOptions(), timezones: timezoneOptions(), languages: languageOptions() }} />
      ) : null}

      {tab === "legal" ? <LegalForm values={legal} /> : null}

      {tab === "security" ? (
        <div className="space-y-6">
          <LimitsForm values={limits} />
          <CaptchaForm provider={captcha?.provider ?? "none"} siteKey={captcha?.siteKey ?? ""} hasSecret={Boolean(captcha?.secretKey)} />
        </div>
      ) : null}

      {tab === "storage" ? <StoragePanel /> : null}

      {tab === "other" ? (
        <div className="grid gap-6 md:grid-cols-2">
          {OTHER.map(([name, href, what]) => (
            <Card key={href}>
              <CardHeader title={<Link href={href} className="text-primary hover:underline">{name}</Link>} subtitle={what} />
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
