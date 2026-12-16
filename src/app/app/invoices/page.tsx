import Link from "next/link";
import { requireCustomer } from "@/core/auth/request-context";
import { listInvoicesFor } from "@/core/billing/invoices";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";
import { StatusBadge } from "@/components/ui/status-badge";

export default async function InvoicesPage() {
  const { session, tenant, db } = await requireCustomer();
  const rows = await listInvoicesFor(db, tenant.id, session.user.id);
  const locale = await getLocale(db, tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Invoices" description="Every confirmed payment has an invoice you can print or download." />
      <TableCard title="Your invoices">
      {rows.length === 0 ? (
        <p className="px-6 py-5 text-[0.9375rem] text-muted">You have no invoices yet. One appears here as soon as a payment is confirmed.</p>
      ) : (
        <table className="w-full text-start text-sm">
          <thead><tr>
            <th>Invoice</th><th>Date</th><th>Total</th><th>Status</th><th><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100">
                <td>{r.number}</td>
                <td>{formatDate(r.issuedAt, locale)}</td>
                <td>{formatMoney(r.total, r.currency, locale)}</td>
                <td><StatusBadge status={r.status === "void" ? "void" : "paid"} label={r.status === "void" ? "Void (refunded)" : "Paid"} /></td>
                <td className="whitespace-nowrap">
                  <a href={`/app/invoices/${r.id}/file`} target="_blank" rel="noopener" className="underline">Print invoice</a>
                  <span aria-hidden="true"> · </span>
                  <a href={`/app/invoices/${r.id}/file?download=1`} className="underline">Download invoice</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </TableCard>
      <p className="text-sm"><Link href="/app/plan" className="underline">Back to My plan</Link></p>
    </div>
  );
}
