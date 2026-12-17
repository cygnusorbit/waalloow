import Link from "next/link";
import { requireCustomer } from "@/core/auth/request-context";
import { listInvoicesFor } from "@/core/billing/invoices";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { session, tenant, db } = await requireCustomer();
  const search = paramsOf(await searchParams);
  const rows = await listInvoicesFor(db, tenant.id, session.user.id);
  const locale = await getLocale(db, tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Invoices" description="Every confirmed payment has an invoice you can print or download." />
      <DataList
        base="/app/invoices" search={search} title="Your invoices" noun="invoices" searchLabel="Search invoices" filename="invoices"
        empty="You have no invoices yet. One appears here as soon as a payment is confirmed."
        rows={rows} rowKey={(r) => r.id} rowLabel={(r) => `invoice ${r.number}`} searchText={(r) => [r.number, r.status === "void" ? "Void refunded" : "Paid"]}
        columns={[
          { head: "Invoice", cell: (r) => r.number },
          { head: "Date", cell: (r) => formatDate(r.issuedAt, locale) },
          { head: "Total", cell: (r) => formatMoney(r.total, r.currency, locale) },
          { head: "Status", cell: (r) => <StatusBadge status={r.status === "void" ? "void" : "paid"} label={r.status === "void" ? "Void (refunded)" : "Paid"} /> },
          { head: "Actions", actions: true, className: "whitespace-nowrap", cell: (r) => (
            <>
              <a href={`/app/invoices/${r.id}/file`} target="_blank" rel="noopener" className="underline">Print invoice</a>
              <span aria-hidden="true"> · </span>
              <a href={`/app/invoices/${r.id}/file?download=1`} className="underline">Download invoice</a>
            </>
          ) },
        ]}
      />
      <p className="text-sm"><Link href="/app/plan" className="underline">Back to My plan</Link></p>
    </div>
  );
}
