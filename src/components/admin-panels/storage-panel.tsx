import { OperationsForm } from "@/components/ops-forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getOps } from "@/core/ops/ops";

/** Storage, retention and free tries. Shown on Platform settings and on Module settings. */
export async function StoragePanel() {
  const { tenant } = await getRequestTenant();
  const ops = await getOps(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <Card>
      <CardHeader title="Storage, retention and free tries" subtitle="Files are kept on the server's disk. The folder is chosen when the site is installed, not here." />
      <CardBody className="pt-0">
        <OperationsForm retentionDays={ops.retentionDays} freeTries={ops.freeTries} />
      </CardBody>
    </Card>
  );
}
