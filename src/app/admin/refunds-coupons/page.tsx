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
      <h1 className="text-2xl font-semibold">Refunds and coupons</h1>

      <h2 className="font-medium">Refund an order</h2>
      <p className="max-w-xl text-sm text-neutral-600">A refund returns the whole order. For a credit pack the credits are taken back (only as many as the customer still has). A refunded backdrop is locked again. The invoice becomes void.</p>
      {refundable.length === 0 ? <p className="text-sm text-neutral-600">No paid orders yet.</p> : (
        <ul className="max-w-3xl divide-y divide-neutral-100">
          {refundable.map((o) => (
            <li key={o.id} className="py-3">
              <p className="text-sm"><span className="font-medium">{o.email}</span> · {o.kind === "credits" ? `${o.credits} credits` : "Backdrop"} · {formatMoney(o.total, o.currency, locale)} · {formatDate(o.createdAt, locale)} · {o.status === "refunded" ? "Refunded" : "Paid"}</p>
              {o.status === "paid" ? <div className="mt-2 max-w-sm"><RefundForm action={refundOrderAction.bind(null, tenant.id, o.id)} /></div> : null}
            </li>
          ))}
        </ul>
      )}

      <h2 className="font-medium">Coupons</h2>
      <p className="max-w-xl text-sm text-neutral-600">Customers type a coupon code when they buy a credit pack. Coupons do not apply to subscriptions yet.</p>
      <CouponForm />
      {coupons.length === 0 ? <p className="text-sm text-neutral-600">No coupons yet.</p> : (
        <table className="w-full max-w-3xl text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Code</th><th className="py-2 pe-4 font-medium">Discount</th><th className="py-2 pe-4 font-medium">Used</th><th className="py-2 pe-4 font-medium">Last day</th><th className="py-2 font-medium" /></tr></thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-b border-neutral-100">
                <td className="py-2 pe-4 font-mono">{c.code}</td>
                <td className="py-2 pe-4">{c.kind === "percent" ? `${c.value}%` : formatMoney(c.value, c.currency ?? "USD", locale)}</td>
                <td className="py-2 pe-4">{c.used}{c.maxUses !== null ? ` of ${c.maxUses}` : ""}</td>
                <td className="py-2 pe-4">{c.expiresAt ? formatDate(c.expiresAt, locale) : "None"}</td>
                <td className="py-2"><form action={setCouponActiveAction.bind(null, c.id, !c.active)}><button type="submit" className="rounded border border-neutral-300 px-2 py-1 hover:bg-neutral-100">{c.active ? "Turn off" : "Turn on"}</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
