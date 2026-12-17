import { GhlForm } from "@/components/ghl-form";
import { GhlOverridePanel } from "@/components/admin-panels/ghl-override-panel";
import { InboundSecretForm } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGlobalGhl } from "@/core/ghl/config";
import { countNeedsReview, hasInboundSecret, listInbound } from "@/core/ghl/inbound";
import { formatDate, getLocale } from "@/core/settings/locale";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";

export default async function GhlPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const g = await getGlobalGhl(getDb(), tenant.id, key);
  const [hasSecret, recent, review, locale] = await Promise.all([hasInboundSecret(getDb(), tenant.id, key), listInbound(getDb(), tenant.id, 20), countNeedsReview(getDb(), tenant.id), getLocale(getDb(), tenant.id)]);
  return (
    <div className="space-y-6">
      <PageHeader title="GoHighLevel" />
      <Card>
        <CardHeader title="Global settings" />
        <CardBody className="pt-0">
          <GhlForm scope="global" values={{ enabled: g.enabled, hasToken: Boolean(g.token), locationId: g.locationId, tags: g.tags.join(", "), redirectUrl: g.redirectUrl, pipelineId: g.pipelineId, signupStageId: g.signupStageId, purchaseStageId: g.purchaseStageId, fieldPlan: g.fieldPlan, fieldCredits: g.fieldCredits }} />
        </CardBody>
      </Card>
      <GhlOverridePanel />
      <Card>
        <CardHeader
          title="Inbound webhooks (from GoHighLevel)"
          subtitle={<>In a GoHighLevel workflow add a &ldquo;Custom webhook&rdquo; action that sends a POST to <code className="break-all">/api/ghl/inbound</code> on this site, with the header <code>x-waalloow-signature</code> set to <code>sha256=</code> plus the HMAC-SHA256 of the body made with the signing secret. The body is JSON with <code>webhookId</code>, <code>type</code>, <code>email</code> and <code>dnd</code>. An <code>Unsubscribe</code> or a <code>ContactDndUpdate</code> with <code>dnd</code> true puts the address on the opt-out and suppression lists. <code>ContactDelete</code> is only logged for you to review; nothing is deleted. Each <code>webhookId</code> is handled once.</>}
        />
        <CardBody className="pt-0">
          <InboundSecretForm hasSecret={hasSecret} />
          {review > 0 ? <p role="alert" className="mt-4 text-[0.8125rem] text-warning-ink">{review} contact deletion {review === 1 ? "request needs" : "requests need"} your review.</p> : null}
        </CardBody>
      </Card>
      <TableCard title="Inbound calls">
        {recent.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No inbound calls yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>When</th><th>Type</th><th>Result</th></tr></thead>
            <tbody>{recent.map((e) => <tr key={e.id}><td>{formatDate(e.createdAt, locale, true)}</td><td>{e.type}</td><td>{e.result}</td></tr>)}</tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}
