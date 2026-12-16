import Link from "next/link";
import { requireCustomer } from "@/core/auth/request-context";
import { listInvoicesFor } from "@/core/billing/invoices";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";

export default async function InvoicesPage() {
  const { session, tenant, db } = await requireCustomer();
  const rows = await listInvoicesFor(db, tenant.id, session.user.id);
  const locale = await getLocale(db, tenant.id);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Invoices</h1>
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600">You have no invoices yet. One appears here as soon as a payment is confirmed.</p>
      ) : (
        <table className="w-full text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500">
            <th className="py-2 pe-4 font-medium">Invoice</th><th className="py-2 pe-4 font-medium">Date</th><th className="py-2 pe-4 font-medium">Total</th><th className="py-2 pe-4 font-medium">Status</th><th className="py-2 font-medium"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td className="py-2 pe-4">{r.number}</td>
                <td className="py-2 pe-4">{formatDate(r.issuedAt, locale)}</td>
                <td className="py-2 pe-4">{formatMoney(r.total, r.currency, locale)}</td>
                <td className="py-2 pe-4">{r.status === "void" ? "Void (refunded)" : "Paid"}</td>
                <td className="py-2 whitespace-nowrap">
                  <a href={`/app/invoices/${r.id}/file`} target="_blank" rel="noopener" className="underline">Print invoice</a>
                  <span aria-hidden="true"> · </span>
                  <a href={`/app/invoices/${r.id}/file?download=1`} className="underline">Download invoice</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-sm"><Link href="/app/plan" className="underline">Back to My plan</Link></p>
    </div>
  );
}
