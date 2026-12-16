import { CreatePlanForm, PlanEditor } from "@/components/plan-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { fromMinorUnits } from "@/core/plans/price";
import { listPlans } from "@/core/plans/service";
import { PageHeader } from "@/components/ui/page-header";

export default async function PlansPage() {
  await requireMaster();
  const plans = await listPlans(getDb());
  return (
    <div className="space-y-6">
      <PageHeader title="Plans and pricing" description={<>Plans say what a customer gets. Add a plan any time (for example Pro Plus). Set a price to sell a plan; the plan with the key &ldquo;free&rdquo; is what everyone gets by default.</>} />
      <CreatePlanForm />
      <div className="max-w-2xl space-y-4">
        {plans.map((p) => (
          <PlanEditor key={p.id} price={fromMinorUnits(p.priceAmount, p.priceCurrency)} currency={p.priceCurrency} interval={p.billingInterval} id={p.id} name={p.name} status={p.status} entitlements={p.entitlements.map((e) => (e.limitValue === null ? e.key : `${e.key}=${e.limitValue}`)).join("\n")} />
        ))}
      </div>
    </div>
  );
}
