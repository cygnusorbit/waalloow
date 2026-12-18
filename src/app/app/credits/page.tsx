import { and, eq } from "drizzle-orm";
import { requireCustomer } from "@/core/auth/request-context";
import { orders } from "@/core/db/schema";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { getBalance, getBalanceBreakdown } from "@/core/payments/ledger";
import { modules } from "@/registry";
import { formatPrice } from "@/core/plans/price";
import { getMoneyFormat } from "@/core/settings/money-format";
import { buildDeps } from "@/modules/backscreen/deps";
import { CREDIT_ACTIONS, getCreditCosts } from "@/core/payments/credit-costs";
import { buyCreditsAction } from "./actions";
import { inputClass } from "@/components/auth-form-styles";
import { Banner } from "@/components/ui/banner";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ order?: string; paid?: string; error?: string; coupon?: string }> }) {
  const q = await searchParams;
  const { session, tenant, origin, db } = await requireCustomer();
  const deps = buildDeps(origin);
  const settings = await getCreditSettings(db, tenant.id, deps.secretsKey);
  const fmt = await getMoneyFormat(db, tenant.id);
  const balance = await getBalance(db, tenant.id, session.user.id);
  const split = (await getBalanceBreakdown(db, tenant.id, session.user.id)).filter((l) => l.module !== null);
  const costs = await getCreditCosts(db, tenant.id, deps.secretsKey);
  const [pending] = q.order
    ? await db.select().from(orders).where(and(eq(orders.id, q.order), eq(orders.tenantId, tenant.id), eq(orders.userId, session.user.id), eq(orders.kind, "credits"), eq(orders.status, "pending"))).limit(1)
    : [];

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Credits" />
      {q.paid ? <Banner tone="success" role="status">Thank you. Your credits appear as soon as the payment is confirmed, usually within a minute.</Banner> : null}
      {q.coupon ? <Banner tone="danger" role="alert">{q.coupon.slice(0, 120)}</Banner> : null}
      {q.error ? <Banner tone="danger" role="alert">We could not start that purchase. Please try again.</Banner> : null}

      <Card>
        <CardBody>
          <p className="text-[0.8125rem] text-muted">Your balance</p>
          <p className="text-3xl font-medium text-ink">{balance}</p>
          {split.length ? (
            <ul className="mt-2 space-y-1 text-[0.9375rem] text-ink">
              {split.map((l) => (
                <li key={l.module}>{modules.find((m) => m.key === l.module)?.name ?? l.module} plan credits: {l.available}{l.nextExpiry ? <span className="text-muted"> (lapse on {l.nextExpiry.toISOString().slice(0, 10)})</span> : null}</li>
              ))}
            </ul>
          ) : null}
          <p className="mt-1 text-[0.9375rem] text-muted">Credits you buy do not expire; credits from your plan lapse on the date shown. What things cost: {CREDIT_ACTIONS.map((a) => `${a.module}, ${a.label}: ${costs[a.key] ?? a.defaultCost} credits`).join("; ")}. Crop is free.</p>
        </CardBody>
      </Card>

      {pending ? (
        <Card>
          <CardHeader title={`Waiting for your payment of ${formatPrice(pending.total, pending.currency, fmt)}`} />
          <CardBody className="space-y-1 pt-0 text-[0.9375rem] text-ink">
            <p className="whitespace-pre-line">{settings.manualInstructions}</p>
            <p>Reference: <code>{pending.id}</code></p>
            <p className="text-muted">{pending.credits} credits are added as soon as it is confirmed.</p>
          </CardBody>
        </Card>
      ) : null}

      <section aria-labelledby="buy" className="space-y-4">
        <h2 id="buy" className="text-lg font-medium text-ink">Buy credits</h2>
        <ul className="grid gap-5 sm:grid-cols-3">
          {settings.bundles.map((b) => (
            <li key={b.id}>
              <Card className="h-full">
                <CardBody>
                  <p className="font-medium text-ink">{b.name}</p>
                  <p className="text-2xl font-medium text-ink">{b.credits}<span className="ms-1 text-[0.9375rem] font-normal text-muted">credits</span></p>
                  <p className="text-[0.9375rem] text-muted">{formatPrice(b.amount, settings.currency, fmt)}</p>
                  <form action={buyCreditsAction.bind(null, b.id)} className="mt-4 space-y-3">
                    <label className="block text-[0.8125rem] text-ink">Coupon code (optional)<input name="coupon" autoComplete="off" maxLength={40} className={`${inputClass} mt-1`} /></label>
                    <button type="submit" className={buttonStyles("primary", "md")}>Buy {b.name}</button>
                  </form>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
