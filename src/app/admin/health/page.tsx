import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { resolveMailerWithSource } from "@/core/email/settings";
import { runHealthChecks } from "@/core/ops/health";
import { getOps } from "@/core/ops/ops";
import { getStorage } from "@/core/storage/local";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default async function BackupsAndHealthPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const { source } = await resolveMailerWithSource(db, tenant.id, key);
  const [checks, ops] = await Promise.all([runHealthChecks(db, tenant.id, { storage: getStorage(), emailSource: source }), getOps(db, tenant.id, key)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Backups and health" description={<>A quick check of the parts the site needs. Reload the page to check again. Monitors can call <code>/api/health</code>.</>} />
      <Card>
        <CardBody flush>
          <ul className="divide-y divide-line text-[0.9375rem]">
            {checks.map((c) => (
              <li key={c.name} className="flex items-start justify-between gap-4 px-6 py-3">
                <span className="font-medium text-ink">{c.name}</span>
                <span className={c.ok ? "text-success-ink" : "text-danger-ink"}>{c.ok ? "OK" : "Problem"}: {c.detail}</span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Backups" />
        <CardBody className="space-y-2 pt-0 text-[0.9375rem] text-muted">
          <p>Backups of the database and files are made by your host, not by this app. Open the Backups page in your Hostinger hPanel to see them and to restore one.</p>
          <p>Maintenance is {ops.maintenance.on ? "on" : "off"}. Old free samples {ops.retentionDays > 0 ? `are deleted after ${ops.retentionDays} days` : "are kept"}.</p>
        </CardBody>
      </Card>
    </div>
  );
}
