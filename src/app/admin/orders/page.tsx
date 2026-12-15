import { desc, eq } from "drizzle-orm";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { orders, user } from "@/core/db/schema";
import { markPaidAction } from "@/modules/backscreen/admin-actions";

export default async function OrdersPage() {
  await requireMaster();
  // The Master sees every tenant's orders on purpose (god mode); each action is audited.
  const rows = await getDb()
    .select({ id: orders.id, tenantId: orders.tenantId, status: orders.status, total: orders.total, currency: orders.currency, createdAt: orders.createdAt, email: user.email })
    .from(orders)
    .innerJoin(user, eq(user.id, orders.userId))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Orders</h1>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No orders yet.</p> : (
        <table className="w-full max-w-4xl text-left text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500">
            <th className="py-2 pr-4 font-medium">Customer</th><th className="py-2 pr-4 font-medium">Total</th><th className="py-2 pr-4 font-medium">Status</th><th className="py-2 font-medium" />
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td className="py-2 pr-4">{r.email}</td>
                <td className="py-2 pr-4">{(r.total / 100).toFixed(2)} {r.currency}</td>
                <td className="py-2 pr-4">{r.status}</td>
                <td className="py-2">
                  {r.status === "pending" ? (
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
