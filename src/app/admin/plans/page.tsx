import Link from "next/link";
import { CreatePlanForm, PlanList, type PlanRow } from "@/components/plan-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { currencySymbol, formatPrice, fromMinorUnits } from "@/core/plans/price";
import { CREDIT_MODULES, creditsLine, isCreditKey, readScopeCredits } from "@/core/plans/plan-credits";
import { listPlans } from "@/core/plans/service";
import { getRequestTenant } from "@/core/auth/request-context";
import { staleNote } from "@/core/settings/stale-note";
import { pickBackdropPlan } from "@/core/plans/backdrop";
import { intervalName } from "@/core/plans/interval";
import { unlockOptions } from "@/core/plans/unlock-options";
import { getMoney } from "@/core/settings/money-format";
import { modules } from "@/registry";
import { FREE_PLAN_KEY } from "@/core/subscriptions/service";
import { Banner } from "@/components/ui/banner";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";

const TABS = [
  { key: "plan", label: "Plan" },
  { key: "one-time", label: "One-Time" },
] as const;

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireMaster();
  const { tab: requested } = await searchParams;
  const tab = TABS.find((t) => t.key === requested)?.key ?? "plan";
  const db = getDb();
  const plans = await listPlans(db);
  const { tenant } = await getRequestTenant();
  const money = await getMoney(db, tenant.id);
  const rows: PlanRow[] = plans.map((p) => ({
    id: p.id,
    canDelete: p.key !== FREE_PLAN_KEY,
    name: p.name,
    status: p.status,
    price: fromMinorUnits(p.priceAmount, p.priceCurrency),
    symbol: currencySymbol(p.priceCurrency, money.format),
    summary: `${p.key} | ${intervalName(p.billingInterval)} | ${creditsLine(p.entitlements)}`,
    interval: p.billingInterval,
    credits: [{ module: "", label: "" }, ...CREDIT_MODULES.map((m) => ({ module: m, label: modules.find((x) => x.key === m)?.name ?? m }))].map((s) => ({ ...s, ...readScopeCredits(p.entitlements, s.module) })),
    unlocks: p.entitlements.filter((e) => !isCreditKey(e.key)).map((e) => ({ key: e.key, limit: e.limitValue === null ? "" : String(e.limitValue), days: e.durationDays == null ? "" : String(e.durationDays) })),
    currencyNote: staleNote(p.priceCurrency, money.currency),
  }));
  const recurring = rows.filter((r) => r.interval !== "one_time");
  const singlePayment = rows.filter((r) => r.interval === "one_time");
  const backdropPlan = pickBackdropPlan(plans);
  return (
    <div className="space-y-6">
      <PageHeader title="Plans and pricing" description={<>Plans say what a customer gets. Add a plan any time (for example Pro Plus). Set a price to sell a plan; the plan with the key &ldquo;free&rdquo; is what everyone gets by default. Drag the handle to put plans in order.</>} />
      {money.currencyIsSet ? null : (
        <Banner tone="info">
          No currency is chosen yet, so prices use {money.currency}. Choose one in <Link href="/admin/platform-settings?tab=general" className="font-medium underline">Platform settings, General</Link>.
        </Banner>
      )}
      <Tabs label="Plans and pricing sections" items={TABS.map((t) => ({ label: t.label, href: `/admin/plans?tab=${t.key}`, active: t.key === tab }))} />
      {tab === "plan" ? (
        <>
          <CreatePlanForm />
          <PlanList plans={recurring} options={unlockOptions(modules)} />
        </>
      ) : null}
      {tab === "one-time" ? (
        <>
          <Banner tone="info">
            {backdropPlan
              ? `One backdrop costs ${formatPrice(backdropPlan.priceAmount, backdropPlan.priceCurrency, money.format)}: the price of "${backdropPlan.name}", the first Active Single Payment plan with a price. The Pricing page, the home page and checkout use it.`
              : "No Single Payment plan is Active with a price yet, so one backdrop uses the starting price. Add one below."}
          </Banner>
          <CreatePlanForm interval="one_time" title="Add a Single Payment plan" subtitle="Paid once, with no renewal. The key is the short name used in code and links. It cannot be changed later." />
          {singlePayment.length ? <PlanList plans={singlePayment} options={unlockOptions(modules)} /> : <Card><CardBody className="text-sm text-muted">No Single Payment plans yet.</CardBody></Card>}
        </>
      ) : null}
    </div>
  );
}
