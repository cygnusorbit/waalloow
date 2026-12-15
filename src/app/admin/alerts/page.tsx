import Link from "next/link";
import { AlertsForm } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getAlerts, getAlertSettings } from "@/core/insights/insights";

export default async function AlertsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [alerts, cfg] = await Promise.all([getAlerts(db, tenant.id, parseSecretsKey(process.env.SECRETS_KEY)), getAlertSettings(db, tenant.id)]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Alerts</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Problems that need you, checked each time you open this page or the Dashboard. Nothing is emailed yet.</p>
      </div>
      {alerts.length === 0 ? <p role="status" className="text-sm text-green-700">No alerts right now.</p> : (
        <ul className="max-w-2xl space-y-2 text-sm">{alerts.map((a) => <li key={a.key} className="rounded border border-amber-300 bg-amber-50 p-3 text-amber-900">{a.text} <Link href={a.href} className="font-medium underline">Open</Link></li>)}</ul>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">When an alert shows</h2>
        <AlertsForm values={cfg} />
      </section>
    </div>
  );
}
