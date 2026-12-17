import { FlagsForm, MaintenanceForm } from "@/components/ops-forms";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { FLAG_KEYS, getOps, KNOWN_FLAGS } from "@/core/ops/ops";

/** Maintenance and feature flags. Shown on Feature flags and on Module settings. */
export async function FlagsPanel() {
  const { tenant } = await getRequestTenant();
  const ops = await getOps(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div className="space-y-6">
      <MaintenanceForm
        title="Maintenance"
        subtitle="While maintenance is on, the public site and the customer area show the message, customers cannot open their pages, and no AI call is made. Sign-in and /admin stay open for the Master."
        on={ops.maintenance.on}
        message={ops.maintenance.message}
      />
      <FlagsForm
        title="Feature flags"
        subtitle="A switch that is off hides the feature for everyone. Each switch is read by the feature it names."
        flags={FLAG_KEYS.map((k) => ({ key: k, label: KNOWN_FLAGS[k], on: ops.flags[k] !== false }))}
      />
    </div>
  );
}
