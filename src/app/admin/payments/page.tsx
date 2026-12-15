import { GraceForm } from "@/components/billing-forms";
import { StripeForm } from "@/components/stripe-form";
import { getBillingSettings } from "@/core/billing/settings";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGatewaySettings } from "@/core/payments/settings";

export default async function PaymentsPage() {
  await requireMaster();
  const { tenant, origin } = await getRequestTenant();
  const s = await getGatewaySettings(getDb(), tenant.id, "stripe", parseSecretsKey(process.env.SECRETS_KEY));
  const billing = await getBillingSettings(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Payments</h1>
      <p className="max-w-xl text-sm text-neutral-600">Without a gateway switched on, customers pay by bank transfer and you mark orders paid by hand.</p>
      <h2 className="font-medium">Stripe {s?.enabled ? `(on, ${s.mode} mode)` : "(off)"}</h2>
      <StripeForm enabled={s?.enabled ?? false} hasKeys={Boolean(s?.config.secretKey)} webhookUrl={`${origin}/api/webhooks/stripe/${tenant.id}`} />
      <h2 className="font-medium">Failed payments</h2>
      <GraceForm graceDays={billing.graceDays} />
    </div>
  );
}
