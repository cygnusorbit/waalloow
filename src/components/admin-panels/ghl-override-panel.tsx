import { GhlForm } from "@/components/ghl-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getModuleOverride } from "@/core/ghl/config";

/** BackScreen's own GoHighLevel settings. Shown on GoHighLevel and on Module settings. */
export async function GhlOverridePanel() {
  const { tenant } = await getRequestTenant();
  const o = await getModuleOverride(getDb(), tenant.id, "backscreen", parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <Card>
      <CardHeader title="BackScreen override" />
      <CardBody className="pt-0">
        <GhlForm scope="backscreen" values={{ useGlobal: o?.useGlobal ?? true, enabled: o?.enabled ?? false, hasToken: Boolean(o?.token), locationId: o?.locationId ?? "", tags: (o?.tags ?? []).join(", "), redirectUrl: o?.redirectUrl ?? "", pipelineId: o?.pipelineId ?? "", signupStageId: o?.signupStageId ?? "", purchaseStageId: o?.purchaseStageId ?? "", fieldPlan: o?.fieldPlan ?? "", fieldCredits: o?.fieldCredits ?? "" }} />
      </CardBody>
    </Card>
  );
}
