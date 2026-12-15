import { GhlForm } from "@/components/ghl-form";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGlobalGhl, getModuleOverride } from "@/core/ghl/config";

export default async function GhlPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const g = await getGlobalGhl(getDb(), tenant.id, key);
  const o = await getModuleOverride(getDb(), tenant.id, "backscreen", key);
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">GoHighLevel</h1>
      <section className="space-y-3">
        <h2 className="font-medium">Global settings</h2>
        <GhlForm scope="global" values={{ enabled: g.enabled, hasToken: Boolean(g.token), locationId: g.locationId, tags: g.tags.join(", "), redirectUrl: g.redirectUrl, pipelineId: g.pipelineId, signupStageId: g.signupStageId, purchaseStageId: g.purchaseStageId, fieldPlan: g.fieldPlan, fieldCredits: g.fieldCredits }} />
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">BackScreen override</h2>
        <GhlForm scope="backscreen" values={{ useGlobal: o?.useGlobal ?? true, enabled: o?.enabled ?? false, hasToken: Boolean(o?.token), locationId: o?.locationId ?? "", tags: (o?.tags ?? []).join(", "), redirectUrl: o?.redirectUrl ?? "", pipelineId: o?.pipelineId ?? "", signupStageId: o?.signupStageId ?? "", purchaseStageId: o?.purchaseStageId ?? "", fieldPlan: o?.fieldPlan ?? "", fieldCredits: o?.fieldCredits ?? "" }} />
      </section>
    </div>
  );
}
