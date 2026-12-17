import { BlockedDomainsForm } from "@/components/blocked-domains-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getBlockedEmailDomains } from "@/core/email/blocked-domains";

export default async function BlockedEmailDomainsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const { domains, custom } = await getBlockedEmailDomains(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div className="space-y-6">
      <PageHeader title="Blocked email domains" description="Visitors who type an address at one of these domains are asked for a permanent address. The check runs before the sign-up is saved. It does not look inside mailboxes." />
      <Card aria-label="Blocked email domains">
        <CardHeader title="Blocked email domains" subtitle="Throwaway-mail services. The starting list is a short sample; add the ones you see." />
        <CardBody className="pt-0"><BlockedDomainsForm domains={domains} custom={custom} /></CardBody>
      </Card>
    </div>
  );
}
