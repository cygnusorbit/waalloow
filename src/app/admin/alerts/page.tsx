import { AlertsForm } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getAlerts, getAlertSettings } from "@/core/insights/insights";
import { Banner } from "@/components/ui/banner";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default async function AlertsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [alerts, cfg] = await Promise.all([getAlerts(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY)), getAlertSettings(db, tenant.id)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Alerts" description="Problems that need you, checked each time you open this page or the Dashboard. Nothing is emailed yet." />
      {alerts.length === 0 ? (
        <Banner tone="success" role="status">No alerts right now.</Banner>
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <Banner key={a.key} tone="warning">
              <span className="min-w-0 flex-1">{a.text}</span>
              <ButtonLink href={a.href} variant="secondary" size="sm">Open</ButtonLink>
            </Banner>
          ))}
        </div>
      )}
      <AlertsForm title="When an alert shows" values={cfg} />
    </div>
  );
}
