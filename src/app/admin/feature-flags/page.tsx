import { FlagsForm, MaintenanceForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getOps, KNOWN_FLAGS, FLAG_KEYS } from "@/core/ops/ops";

export default async function FeatureFlagsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const ops = await getOps(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Feature flags and maintenance</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Only the Master can change these, and every save is in the audit log.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Maintenance</h2>
        <p className="max-w-xl text-sm text-neutral-600">While maintenance is on, the public site and the customer area show the message, customers cannot open their pages, and no AI call is made. Sign-in and /admin stay open for the Master.</p>
        <MaintenanceForm on={ops.maintenance.on} message={ops.maintenance.message} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Feature flags</h2>
        <p className="max-w-xl text-sm text-neutral-600">A switch that is off hides the feature for everyone. Each switch is read by the feature it names.</p>
        <FlagsForm flags={FLAG_KEYS.map((k) => ({ key: k, label: KNOWN_FLAGS[k], on: ops.flags[k] !== false }))} />
      </section>
    </div>
  );
}
