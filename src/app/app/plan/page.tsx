import Link from "next/link";
import { eq } from "drizzle-orm";
import { startUpgradeAction } from "@/core/subscriptions/actions";
import { requireCustomer } from "@/core/auth/request-context";
import { plans } from "@/core/db/schema";
import { pickBackdropPlan } from "@/core/plans/backdrop";
import { intervalPer } from "@/core/plans/interval";
import { formatPrice } from "@/core/plans/price";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getMoneyFormat } from "@/core/settings/money-format";
import { getUserPlan } from "@/core/subscriptions/service";
import { buildDeps } from "@/modules/backscreen/deps";
import { getSettings } from "@/modules/backscreen/service";
import { Banner } from "@/components/ui/banner";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

const LINK = "text-primary hover:underline";

export default async function MyPlanPage({ searchParams }: { searchParams: Promise<{ manual?: string; upgraded?: string; error?: string }> }) {
  const q = await searchParams;
  const { session, tenant, origin, db } = await requireCustomer();
  const mine = await getUserPlan(db, tenant.id, session.user.id);
  const all = await db.select().from(plans).where(eq(plans.status, "active"));
  const paid = all.filter((p) => p.priceAmount > 0 && p.id !== mine.plan?.id && p.id !== pickBackdropPlan(all)?.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const locale = await getLocale(db, tenant.id);
  const fmt = await getMoneyFormat(db, tenant.id);
  const manualPlan = q.manual ? all.find((p) => p.id === q.manual) : undefined;
  const manual = manualPlan ? (await getSettings(buildDeps(origin), tenant.id)).manualInstructions : null;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My plan" />
      {q.upgraded ? <Banner tone="success" role="status">Thank you. Your plan updates as soon as the payment is confirmed, usually within a minute.</Banner> : null}
      {q.error ? <Banner tone="danger" role="alert">We could not start the payment. Please try again.</Banner> : null}

      <Card>
        <CardBody>
          <p className="text-[0.8125rem] text-muted">You are on</p>
          <p className="text-xl font-medium text-ink">{mine.plan?.name ?? "Free"}</p>
          {mine.subscription?.currentPeriodEnd ? <p className="mt-1 text-[0.9375rem] text-muted">{mine.subscription.status === "past_due" ? "Your last payment failed." : `Paid until ${formatDate(mine.subscription.currentPeriodEnd, locale)}.`}</p> : null}
        </CardBody>
      </Card>

      <p className="text-[0.9375rem]"><Link href="/app/invoices" className={LINK}>Invoices</Link><span aria-hidden="true" className="text-faint"> · </span><Link href="/app/payment-method" className={LINK}>Payment method</Link><span aria-hidden="true" className="text-faint"> · </span><Link href="/app/credits" className={LINK}>Credits</Link></p>

      {manualPlan && manual ? (
        <Card>
          <CardHeader title={`To switch to ${manualPlan.name} (${formatPrice(manualPlan.priceAmount, manualPlan.priceCurrency, fmt)} ${intervalPer(manualPlan.billingInterval)})`} />
          <CardBody className="space-y-1 pt-0 text-[0.9375rem] text-ink">
            <p className="whitespace-pre-line">{manual}</p>
            <p>Reference: <code>{session.user.email} / {manualPlan.key}</code></p>
            <p className="text-muted">We will switch your plan as soon as the payment is confirmed.</p>
          </CardBody>
        </Card>
      ) : null}

      {paid.length > 0 ? (
        <section aria-labelledby="up" className="space-y-4">
          <h2 id="up" className="text-lg font-medium text-ink">Upgrade</h2>
          <ul className="grid gap-5 sm:grid-cols-2">
            {paid.map((p) => (
              <li key={p.id}>
                <Card className="h-full">
                  <CardBody>
                    <p className="font-medium text-ink">{p.name}</p>
                    <p className="text-[0.9375rem] text-muted">{formatPrice(p.priceAmount, p.priceCurrency, fmt)} {intervalPer(p.billingInterval)}</p>
                    <form action={startUpgradeAction.bind(null, p.id)} className="mt-4">
                      <button type="submit" className={buttonStyles("primary", "md")}>Choose {p.name}</button>
                    </form>
                  </CardBody>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
