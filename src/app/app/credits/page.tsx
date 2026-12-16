import { and, eq } from "drizzle-orm";
import { buttonClass, inputClass } from "@/components/auth-form-styles";
import { requireCustomer } from "@/core/auth/request-context";
import { orders } from "@/core/db/schema";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { getBalance } from "@/core/payments/ledger";
import { formatPrice } from "@/core/plans/price";
import { buildDeps } from "@/modules/backscreen/deps";
import { CREDIT_ACTIONS, getCreditCosts } from "@/core/payments/credit-costs";
import { buyCreditsAction } from "./actions";
import { PageHeader } from "@/components/ui/page-header";

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ order?: string; paid?: string; error?: string; coupon?: string }> }) {
  const q = await searchParams;
  const { session, tenant, origin, db } = await requireCustomer();
  const deps = buildDeps(origin);
  const settings = await getCreditSettings(db, tenant.id, deps.secretsKey);
  const balance = await getBalance(db, tenant.id, session.user.id);
  const costs = await getCreditCosts(db, tenant.id, deps.secretsKey);
  const [pending] = q.order
    ? await db.select().from(orders).where(and(eq(orders.id, q.order), eq(orders.tenantId, tenant.id), eq(orders.userId, session.user.id), eq(orders.kind, "credits"), eq(orders.status, "pending"))).limit(1)
    : [];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Credits" />
      {q.paid ? <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-900">Thank you. Your credits appear as soon as the payment is confirmed, usually within a minute.</p> : null}
      {q.coupon ? <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-900">{q.coupon.slice(0, 120)}</p> : null}
      {q.error ? <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-900">We could not start that purchase. Please try again.</p> : null}

      <section className="rounded-lg border border-neutral-200 p-4">
        <p className="text-sm text-neutral-500">Your balance</p>
        <p className="text-3xl font-semibold">{balance}</p>
        <p className="mt-1 text-sm text-neutral-600">Credits do not expire. What things cost: {CREDIT_ACTIONS.map((a) => `${a.module}, ${a.label}: ${costs[a.key] ?? a.defaultCost} credits`).join("; ")}. Crop is free.</p>
      </section>

      {pending ? (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium">Waiting for your payment of {formatPrice(pending.total, pending.currency)}</p>
          <p className="mt-1 whitespace-pre-line">{settings.manualInstructions}</p>
          <p className="mt-1">Reference: <code>{pending.id}</code></p>
          <p className="mt-1 text-neutral-600">{pending.credits} credits are added as soon as it is confirmed.</p>
        </section>
      ) : null}

      <section aria-labelledby="buy" className="space-y-3">
        <h2 id="buy" className="text-lg font-semibold">Buy credits</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {settings.bundles.map((b) => (
            <li key={b.id} className="rounded-lg border border-neutral-200 bg-(--surface) p-4">
              <p className="font-medium">{b.name}</p>
              <p className="text-2xl font-semibold">{b.credits}<span className="ms-1 text-sm font-normal text-neutral-500">credits</span></p>
              <p className="text-sm text-neutral-600">{formatPrice(b.amount, settings.currency)}</p>
              <form action={buyCreditsAction.bind(null, b.id)} className="mt-3">
                <label className="mb-2 block text-xs font-medium text-neutral-600">Coupon code (optional)<input name="coupon" autoComplete="off" maxLength={40} className={`${inputClass} mt-1`} /></label>
                <button type="submit" className={`${buttonClass} w-auto`}>Buy {b.name}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
