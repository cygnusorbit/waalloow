import { desc, eq } from "drizzle-orm";
import { CreditPacksForm } from "@/components/credit-packs-form";
import { GrantCreditsForm } from "@/components/grant-credits-form";
import { bundlesToText, getCreditSettings } from "@/core/payments/credit-packs";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { creditLedger, user } from "@/core/db/schema";

export default async function CreditsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const cs = await getCreditSettings(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const rows = await getDb()
    .select({ id: creditLedger.id, delta: creditLedger.delta, reason: creditLedger.reason, at: creditLedger.createdAt, email: user.email })
    .from(creditLedger)
    .innerJoin(user, eq(user.id, creditLedger.userId))
    .where(eq(creditLedger.tenantId, tenant.id))
    .orderBy(desc(creditLedger.createdAt))
    .limit(50);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Credits</h1>
      <h2 className="font-medium">Credit packs customers can buy</h2>
      <CreditPacksForm currency={cs.currency} bundles={bundlesToText(cs.bundles, cs.currency)} manualInstructions={cs.manualInstructions} />
      <h2 className="font-medium">Give credits to a customer</h2>
      <GrantCreditsForm />
      <h2 className="font-medium">Latest movements</h2>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No credit movements yet.</p> : (
        <table className="w-full max-w-3xl text-left text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100"><td className="py-2 pr-4">{r.email}</td><td className="py-2 pr-4">{r.delta > 0 ? `+${r.delta}` : r.delta}</td><td className="py-2 pr-4">{r.reason}</td><td className="py-2">{r.at.toISOString().slice(0, 10)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
