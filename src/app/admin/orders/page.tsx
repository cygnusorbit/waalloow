import { desc, eq } from "drizzle-orm";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getDb } from "@/core/db/client";
import { invoices, orders, user } from "@/core/db/schema";
import { formatMoney, getLocale } from "@/core/settings/locale";
import { getRequestTenant } from "@/core/auth/request-context";
import { markPaidAction } from "@/modules/backscreen/admin-actions";

export default async function OrdersPage() {
  const admin = await requireStaffAs(["support", "finance"]);
  const { tenant } = await getRequestTenant();
  const locale = await getLocale(getDb(), tenant.id);
  // The Master sees every tenant's orders on purpose (god mode); each action is audited.
  const rows = await getDb()
    .select({ id: orders.id, tenantId: orders.tenantId, status: orders.status, total: orders.total, currency: orders.currency, createdAt: orders.createdAt, email: user.email })
    .from(orders)
    .innerJoin(user, eq(user.id, orders.userId))
    .where(admin.master ? undefined : eq(orders.tenantId, tenant.id)) // staff only ever see this site's orders
    .orderBy(desc(orders.createdAt))
    .limit(100);
  const numbers = new Map((await getDb().select({ orderId: invoices.orderId, number: invoices.number }).from(invoices)).map((i) => [i.orderId, i.number]));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Orders and invoices</h1>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No orders yet.</p> : (
        <table className="w-full max-w-4xl text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500">
            <th className="py-2 pe-4 font-medium">Customer</th><th className="py-2 pe-4 font-medium">Total</th><th className="py-2 pe-4 font-medium">Status</th><th className="py-2 pe-4 font-medium">Invoice</th><th className="py-2 font-medium" />
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td className="py-2 pe-4">{r.email}</td>
                <td className="py-2 pe-4">{formatMoney(r.total, r.currency, locale)}</td>
                <td className="py-2 pe-4">{r.status}</td>
                <td className="py-2 pe-4">{numbers.get(r.id) ?? ""}</td>
                <td className="py-2">
                  {admin.master && r.status === "pending" ? (
                    <form action={markPaidAction.bind(null, r.tenantId, r.id)}><button type="submit" className="rounded border border-neutral-300 px-2 py-1 hover:bg-neutral-100">Mark paid</button></form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
