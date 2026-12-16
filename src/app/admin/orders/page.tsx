import { desc, eq } from "drizzle-orm";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getDb } from "@/core/db/client";
import { invoices, orders, user } from "@/core/db/schema";
import { formatMoney, getLocale } from "@/core/settings/locale";
import { getRequestTenant } from "@/core/auth/request-context";
import { markPaidAction } from "@/modules/backscreen/admin-actions";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatCard } from "@/components/ui/stat-card";
import { PersonCell } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import { buttonStyles } from "@/components/ui/button";

const smallButton = buttonStyles("secondary", "sm");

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
    <div className="space-y-6">
      <PageHeader title="Orders and invoices" description="The latest 100 orders with their invoice numbers." />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="cart" tone="primary" label="Orders shown" value={String(rows.length)} />
        <StatCard icon="check" tone="success" label="Paid" value={String(rows.filter((r) => r.status === "paid").length)} />
        <StatCard icon="bolt" tone="warning" label="Pending" value={String(rows.filter((r) => r.status === "pending").length)} />
        <StatCard icon="file" tone="info" label="With an invoice" value={String(rows.filter((r) => numbers.has(r.id)).length)} />
      </dl>
      <TableCard title="Orders">
      {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No orders yet.</p> : (
        <table className="w-full text-start text-sm">
          <thead><tr>
            <th>Customer</th><th>Total</th><th>Status</th><th>Invoice</th><th />
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td><PersonCell name={r.email} /></td>
                <td>{formatMoney(r.total, r.currency, locale)}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>{numbers.get(r.id) ?? ""}</td>
                <td>
                  {admin.master && r.status === "pending" ? (
                    <form action={markPaidAction.bind(null, r.tenantId, r.id)}><button type="submit" className={smallButton}>Mark paid</button></form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
    </div>
  );
}
