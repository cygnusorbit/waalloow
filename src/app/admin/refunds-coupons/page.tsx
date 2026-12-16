import { desc, eq } from "drizzle-orm";
import { CouponForm, RefundForm } from "@/components/billing-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { setCouponActiveAction } from "@/core/billing/actions";
import { listCoupons } from "@/core/billing/coupons";
import { getDb } from "@/core/db/client";
import { orders, user } from "@/core/db/schema";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { refundOrderAction } from "@/modules/backscreen/admin-actions";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { buttonStyles } from "@/components/ui/button";

const smallButton = buttonStyles("secondary", "sm");

export default async function RefundsAndCouponsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const locale = await getLocale(db, tenant.id);
  const paid = await db
    .select({ id: orders.id, status: orders.status, total: orders.total, currency: orders.currency, kind: orders.kind, credits: orders.credits, createdAt: orders.createdAt, email: user.email })
    .from(orders)
    .innerJoin(user, eq(user.id, orders.userId))
    .where(eq(orders.tenantId, tenant.id))
    .orderBy(desc(orders.createdAt))
    .limit(50);
  const refundable = paid.filter((o) => o.status === "paid" || o.status === "refunded");
  const coupons = await listCoupons(db, tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Refunds and coupons" description="Return a paid order, or manage the coupon codes customers type when they buy credits." />

      <h2 className="font-medium">Refund an order</h2>
      <p className="max-w-xl text-sm text-neutral-600">A refund returns the whole order. For a credit pack the credits are taken back (only as many as the customer still has). A refunded backdrop is locked again. The invoice becomes void.</p>
      <TableCard title="Paid orders">
      {refundable.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No paid orders yet.</p> : (
        <ul className="divide-y divide-line px-6">
          {refundable.map((o) => (
            <li key={o.id} className="py-3">
              <p className="text-sm"><span className="font-medium">{o.email}</span> · {o.kind === "credits" ? `${o.credits} credits` : "Backdrop"} · {formatMoney(o.total, o.currency, locale)} · {formatDate(o.createdAt, locale)} · {o.status === "refunded" ? "Refunded" : "Paid"}</p>
              {o.status === "paid" ? <div className="mt-2 max-w-sm"><RefundForm action={refundOrderAction.bind(null, tenant.id, o.id)} /></div> : null}
            </li>
          ))}
        </ul>
      )}
      </TableCard>

      <h2 className="font-medium">Coupons</h2>
      <p className="max-w-xl text-sm text-neutral-600">Customers type a coupon code when they buy a credit pack. Coupons do not apply to subscriptions yet.</p>
      <CouponForm />
      <TableCard title="All coupons">
      {coupons.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No coupons yet.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr><th>Code</th><th>Discount</th><th>Used</th><th>Last day</th><th /></tr></thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-b border-neutral-100">
                <td className="font-mono">{c.code}</td>
                <td>{c.kind === "percent" ? `${c.value}%` : formatMoney(c.value, c.currency ?? "USD", locale)}</td>
                <td>{c.used}{c.maxUses !== null ? ` of ${c.maxUses}` : ""}</td>
                <td>{c.expiresAt ? formatDate(c.expiresAt, locale) : "None"}</td>
                <td><form action={setCouponActiveAction.bind(null, c.id, !c.active)}><button type="submit" className={smallButton}>{c.active ? "Turn off" : "Turn on"}</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
