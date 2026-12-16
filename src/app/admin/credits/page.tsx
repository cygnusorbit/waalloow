import { desc, eq } from "drizzle-orm";
import { CreditCostsForm } from "@/components/credit-costs-form";
import { CreditPacksForm } from "@/components/credit-packs-form";
import { CREDIT_ACTIONS, getCreditCosts } from "@/core/payments/credit-costs";
import { GrantCreditsForm } from "@/components/grant-credits-form";
import { bundlesToText, getCreditSettings } from "@/core/payments/credit-packs";
import { analyseMargin, canSwitch, creditValue, getPricing } from "@/core/payments/pricing";
import { minorToInput } from "@/core/ai/usage";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { creditLedger, user } from "@/core/db/schema";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { PageHeader } from "@/components/ui/page-header";

export default async function CreditsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const locale = await getLocale(getDb(), tenant.id);
  const cs = await getCreditSettings(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const costs = await getCreditCosts(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const pricing = await getPricing(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const currency = (await getGeneralSettings(getDb(), tenant.id)).currency || "USD";
  const sameCurrency = cs.currency === currency;
  const value = creditValue(cs.bundles);
  const marginNote = (key: string, credits: number): { note: string; tone: "ok" | "warn" | "muted" } => {
    const vendorCost = pricing.vendorCosts[key] ?? 0;
    if (vendorCost <= 0) return { note: "Enter what we pay per use to see the margin.", tone: "muted" };
    if (!sameCurrency) return { note: `The credit packs are in ${cs.currency} and costs are in ${currency}, so the margin cannot be worked out.`, tone: "muted" };
    const m = analyseMargin({ credits, vendorCost, valuePerCredit: value, targetPct: pricing.targetMarginPct });
    if (m.status === "unknown") return { note: "Add a credit pack to see the margin.", tone: "muted" };
    const head = `Earns ${formatMoney(Math.round(m.revenue), currency, locale)} per use at the cheapest pack, margin ${Math.round(m.marginPct)}%.`;
    if (m.status === "ok") return { note: head, tone: "ok" };
    return { note: `${head} ${m.status === "loss" ? "This loses money." : `Below the ${pricing.targetMarginPct}% target.`} At least ${m.minCredits} credits reaches the target.`, tone: "warn" };
  };
  const rows = await getDb()
    .select({ id: creditLedger.id, delta: creditLedger.delta, reason: creditLedger.reason, at: creditLedger.createdAt, email: user.email })
    .from(creditLedger)
    .innerJoin(user, eq(user.id, creditLedger.userId))
    .where(eq(creditLedger.tenantId, tenant.id))
    .orderBy(desc(creditLedger.createdAt))
    .limit(50);
  return (
    <div className="space-y-6">
      <PageHeader title="Add-ons and credits" />
      <h2 className="font-medium">Credit costs</h2>
      <p className="max-w-xl text-sm text-neutral-600">What each action costs a customer in credits, what each use costs us, and which CreativeStudio tools are on. A change applies from the next time a customer uses it. The margin lines show the saved values and use the cheapest credit pack below.</p>
      <CreditCostsForm
        currency={currency}
        margin={String(pricing.targetMarginPct)}
        rows={CREDIT_ACTIONS.map((a) => {
          const cost = costs[a.key] ?? a.defaultCost;
          return { key: a.key, module: a.module, label: a.label, cost, vendor: minorToInput(pricing.vendorCosts[a.key] ?? 0, currency), canSwitch: canSwitch(a), on: !pricing.off.includes(a.key), ...marginNote(a.key, cost) };
        })}
      />
      <h2 className="font-medium">Credit packs customers can buy</h2>
      <CreditPacksForm currency={cs.currency} bundles={bundlesToText(cs.bundles, cs.currency)} manualInstructions={cs.manualInstructions} />
      <h2 className="font-medium">Give credits to a customer</h2>
      <GrantCreditsForm />
      <h2 className="font-medium">Latest movements</h2>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No credit movements yet.</p> : (
        <table className="w-full text-start text-sm">
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100"><td className="py-2 pe-4">{r.email}</td><td className="py-2 pe-4">{r.delta > 0 ? `+${r.delta}` : r.delta}</td><td className="py-2 pe-4">{r.reason}</td><td className="py-2">{formatDate(r.at, locale)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
