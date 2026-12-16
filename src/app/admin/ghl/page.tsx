import { GhlForm } from "@/components/ghl-form";
import { InboundSecretForm } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGlobalGhl, getModuleOverride } from "@/core/ghl/config";
import { countNeedsReview, hasInboundSecret, listInbound } from "@/core/ghl/inbound";
import { formatDate, getLocale } from "@/core/settings/locale";
import { PageHeader } from "@/components/ui/page-header";

export default async function GhlPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const g = await getGlobalGhl(getDb(), tenant.id, key);
  const o = await getModuleOverride(getDb(), tenant.id, "backscreen", key);
  const [hasSecret, recent, review, locale] = await Promise.all([hasInboundSecret(getDb(), tenant.id, key), listInbound(getDb(), tenant.id, 20), countNeedsReview(getDb(), tenant.id), getLocale(getDb(), tenant.id)]);
  return (
    <div className="space-y-8">
      <PageHeader title="GoHighLevel" />
      <section className="space-y-3">
        <h2 className="font-medium">Global settings</h2>
        <GhlForm scope="global" values={{ enabled: g.enabled, hasToken: Boolean(g.token), locationId: g.locationId, tags: g.tags.join(", "), redirectUrl: g.redirectUrl, pipelineId: g.pipelineId, signupStageId: g.signupStageId, purchaseStageId: g.purchaseStageId, fieldPlan: g.fieldPlan, fieldCredits: g.fieldCredits }} />
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">BackScreen override</h2>
        <GhlForm scope="backscreen" values={{ useGlobal: o?.useGlobal ?? true, enabled: o?.enabled ?? false, hasToken: Boolean(o?.token), locationId: o?.locationId ?? "", tags: (o?.tags ?? []).join(", "), redirectUrl: o?.redirectUrl ?? "", pipelineId: o?.pipelineId ?? "", signupStageId: o?.signupStageId ?? "", purchaseStageId: o?.purchaseStageId ?? "", fieldPlan: o?.fieldPlan ?? "", fieldCredits: o?.fieldCredits ?? "" }} />
      </section>
      <section className="space-y-3">
        <h2 className="font-medium">Inbound webhooks (from GoHighLevel)</h2>
        <p className="max-w-xl text-sm text-neutral-600">
          In a GoHighLevel workflow add a &ldquo;Custom webhook&rdquo; action that sends a POST to <code className="break-all">/api/ghl/inbound</code> on this site, with the header <code>x-waalloow-signature</code> set to <code>sha256=</code> plus the HMAC-SHA256 of the body made with the signing secret. The body is JSON with <code>webhookId</code>, <code>type</code>, <code>email</code> and <code>dnd</code>. An <code>Unsubscribe</code> or a <code>ContactDndUpdate</code> with <code>dnd</code> true puts the address on the opt-out and suppression lists. <code>ContactDelete</code> is only logged for you to review; nothing is deleted. Each <code>webhookId</code> is handled once.
        </p>
        <InboundSecretForm hasSecret={hasSecret} />
        {review > 0 ? <p role="alert" className="text-sm text-amber-700">{review} contact deletion {review === 1 ? "request needs" : "requests need"} your review.</p> : null}
        {recent.length === 0 ? <p className="text-sm text-neutral-600">No inbound calls yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">When</th><th className="py-2 pe-4 font-medium">Type</th><th className="py-2 font-medium">Result</th></tr></thead>
            <tbody>{recent.map((e) => <tr key={e.id} className="border-b border-neutral-100"><td className="py-2 pe-4">{formatDate(e.createdAt, locale, true)}</td><td className="py-2 pe-4">{e.type}</td><td className="py-2">{e.result}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}
