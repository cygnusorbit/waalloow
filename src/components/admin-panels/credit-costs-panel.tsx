import { CreditCostsForm } from "@/components/credit-costs-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getRequestTenant } from "@/core/auth/request-context";
import { minorToInput } from "@/core/ai/usage";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { CREDIT_ACTIONS, getCreditCosts } from "@/core/payments/credit-costs";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { analyseMargin, canSwitch, creditValue, getPricing } from "@/core/payments/pricing";
import { formatMoney, getLocale } from "@/core/settings/locale";
import { getGeneralSettings } from "@/core/settings/platform-settings";

/** What each action costs in credits, what it costs us, and the margin. Shown on Credits and on Module settings. */
export async function CreditCostsPanel() {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const [locale, cs, costs, pricing, general] = await Promise.all([getLocale(db, tenant.id), getCreditSettings(db, tenant.id, key), getCreditCosts(db, tenant.id, key), getPricing(db, tenant.id, key), getGeneralSettings(db, tenant.id)]);
  const currency = general.currency || "USD";
  const sameCurrency = cs.currency === currency;
  const value = creditValue(cs.bundles);
  const marginNote = (k: string, credits: number): { note: string; tone: "ok" | "warn" | "muted" } => {
    const vendorCost = pricing.vendorCosts[k] ?? 0;
    if (vendorCost <= 0) return { note: "Enter what we pay per use to see the margin.", tone: "muted" };
    if (!sameCurrency) return { note: `The credit packs are in ${cs.currency} and costs are in ${currency}, so the margin cannot be worked out.`, tone: "muted" };
    const m = analyseMargin({ credits, vendorCost, valuePerCredit: value, targetPct: pricing.targetMarginPct });
    if (m.status === "unknown") return { note: "Add a credit pack to see the margin.", tone: "muted" };
    const head = `Earns ${formatMoney(Math.round(m.revenue), currency, locale)} per use at the cheapest pack, margin ${Math.round(m.marginPct)}%.`;
    if (m.status === "ok") return { note: head, tone: "ok" };
    return { note: `${head} ${m.status === "loss" ? "This loses money." : `Below the ${pricing.targetMarginPct}% target.`} At least ${m.minCredits} credits reaches the target.`, tone: "warn" };
  };
  return (
    <Card>
      <CardHeader title="Credit costs" subtitle="What each action costs a customer in credits, what each use costs us, and which CreativeStudio tools are on. A change applies from the next time a customer uses it. The margin lines show the saved values and use the cheapest credit pack." />
      <CardBody className="pt-0">
        <CreditCostsForm
          currency={currency}
          margin={String(pricing.targetMarginPct)}
          rows={CREDIT_ACTIONS.map((a) => {
            const cost = costs[a.key] ?? a.defaultCost;
            return { key: a.key, module: a.module, label: a.label, cost, vendor: minorToInput(pricing.vendorCosts[a.key] ?? 0, currency), canSwitch: canSwitch(a), on: !pricing.off.includes(a.key), ...marginNote(a.key, cost) };
          })}
        />
      </CardBody>
    </Card>
  );
}
