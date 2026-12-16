import Link from "next/link";
import { eq } from "drizzle-orm";
import { startUpgradeAction } from "@/core/subscriptions/actions";
import { buttonClass } from "@/components/auth-form-styles";
import { requireCustomer } from "@/core/auth/request-context";
import { plans } from "@/core/db/schema";
import { formatPrice } from "@/core/plans/price";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getUserPlan } from "@/core/subscriptions/service";
import { buildDeps } from "@/modules/backscreen/deps";
import { getSettings } from "@/modules/backscreen/service";
import { PageHeader } from "@/components/ui/page-header";

export default async function MyPlanPage({ searchParams }: { searchParams: Promise<{ manual?: string; upgraded?: string; error?: string }> }) {
  const q = await searchParams;
  const { session, tenant, origin, db } = await requireCustomer();
  const mine = await getUserPlan(db, tenant.id, session.user.id);
  const all = await db.select().from(plans).where(eq(plans.status, "active"));
  const paid = all.filter((p) => p.priceAmount > 0 && p.id !== mine.plan?.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const locale = await getLocale(db, tenant.id);
  const manualPlan = q.manual ? all.find((p) => p.id === q.manual) : undefined;
  const manual = manualPlan ? (await getSettings(buildDeps(origin), tenant.id)).manualInstructions : null;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My plan" />
      {q.upgraded ? <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-900">Thank you. Your plan updates as soon as the payment is confirmed, usually within a minute.</p> : null}
      {q.error ? <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-900">We could not start the payment. Please try again.</p> : null}

      <section className="rounded-lg border border-neutral-200 p-4">
        <p className="text-sm text-neutral-500">You are on</p>
        <p className="text-xl font-semibold">{mine.plan?.name ?? "Free"}</p>
        {mine.subscription?.currentPeriodEnd ? <p className="mt-1 text-sm text-neutral-600">{mine.subscription.status === "past_due" ? "Your last payment failed." : `Paid until ${formatDate(mine.subscription.currentPeriodEnd, locale)}.`}</p> : null}
      </section>

      <p className="text-sm"><Link href="/app/invoices" className="underline">Invoices</Link><span aria-hidden="true"> · </span><Link href="/app/payment-method" className="underline">Payment method</Link><span aria-hidden="true"> · </span><Link href="/app/credits" className="underline">Credits</Link></p>

      {manualPlan && manual ? (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium">To switch to {manualPlan.name} ({formatPrice(manualPlan.priceAmount, manualPlan.priceCurrency)} per {manualPlan.billingInterval})</p>
          <p className="mt-1 whitespace-pre-line">{manual}</p>
          <p className="mt-1">Reference: <code>{session.user.email} / {manualPlan.key}</code></p>
          <p className="mt-1 text-neutral-600">We will switch your plan as soon as the payment is confirmed.</p>
        </section>
      ) : null}

      {paid.length > 0 ? (
        <section aria-labelledby="up" className="space-y-3">
          <h2 id="up" className="text-lg font-semibold">Upgrade</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {paid.map((p) => (
              <li key={p.id} className="rounded-lg border border-neutral-200 p-4">
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-neutral-600">{formatPrice(p.priceAmount, p.priceCurrency)} per {p.billingInterval}</p>
                <form action={startUpgradeAction.bind(null, p.id)} className="mt-3">
                  <button type="submit" className={`${buttonClass} w-auto`}>Choose {p.name}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
