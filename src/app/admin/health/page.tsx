import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { resolveMailerWithSource } from "@/core/email/settings";
import { runHealthChecks } from "@/core/ops/health";
import { getOps } from "@/core/ops/ops";
import { getStorage } from "@/core/storage/local";

export default async function BackupsAndHealthPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const { source } = await resolveMailerWithSource(db, tenant.id, key);
  const [checks, ops] = await Promise.all([runHealthChecks(db, tenant.id, { storage: getStorage(), emailSource: source }), getOps(db, tenant.id, key)]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Backups and health</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">A quick check of the parts the site needs. Reload the page to check again. Monitors can call <code>/api/health</code>.</p>
      </div>
      <ul className="max-w-xl divide-y divide-neutral-100 text-sm">
        {checks.map((c) => (
          <li key={c.name} className="flex items-start justify-between gap-4 py-2">
            <span className="font-medium">{c.name}</span>
            <span className={c.ok ? "text-green-700" : "text-red-600"}>{c.ok ? "OK" : "Problem"}: {c.detail}</span>
          </li>
        ))}
      </ul>
      <section className="max-w-xl space-y-2 text-sm text-neutral-700">
        <h2 className="text-lg font-semibold">Backups</h2>
        <p>Backups of the database and files are made by your host, not by this app. Open the Backups page in your Hostinger hPanel to see them and to restore one.</p>
        <p>Maintenance is {ops.maintenance.on ? "on" : "off"}. Old free samples {ops.retentionDays > 0 ? `are deleted after ${ops.retentionDays} days` : "are kept"}.</p>
      </section>
    </div>
  );
}
