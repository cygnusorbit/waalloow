import { desc, eq } from "drizzle-orm";
import { RefundForm } from "@/components/billing-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { invoices, orders, user } from "@/core/db/schema";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { refundOrderAction } from "@/modules/backscreen/admin-actions";
import { PersonCell } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { StatStrip } from "@/components/ui/stat-strip";
import { TableCard } from "@/components/ui/table-card";

const BASE = "/admin/refunds";

export default async function RefundsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [locale, general] = await Promise.all([getLocale(db, tenant.id), getGeneralSettings(db, tenant.id)]);
  const currency = general.currency || "USD";
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["status"]);
  const all = (
    await db
      .select({ id: orders.id, userId: orders.userId, status: orders.status, kind: orders.kind, credits: orders.credits, total: orders.total, currency: orders.currency, createdAt: orders.createdAt, email: user.email, name: user.name })
      .from(orders)
      .innerJoin(user, eq(user.id, orders.userId))
      .where(eq(orders.tenantId, tenant.id))
      .orderBy(desc(orders.createdAt))
      .limit(20000)
  ).filter((o) => o.status === "paid" || o.status === "refunded");
  const numbers = new Map((await db.select({ orderId: invoices.orderId, number: invoices.number }).from(invoices)).map((i) => [i.orderId, i.number]));
  const shown = all.filter((o) => (!query.filters.status || o.status === query.filters.status) && matchesSearch(query.q, o.email, o.name, numbers.get(o.id)));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  const count = (status: string) => all.filter((o) => o.status === status).length;
  const refundedSum = all.filter((o) => o.status === "refunded" && o.currency === currency).reduce((n, o) => n + o.total, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Refunds" description="A refund returns the whole order. For a credit pack the credits are taken back (only as many as the customer still has). A refunded backdrop is locked again. The invoice becomes void." />
      <StatStrip
        items={[
          { label: "Paid orders", value: String(count("paid")), icon: "check" },
          { label: "Refunded orders", value: String(count("refunded")), icon: "refund" },
          { label: "Refunded total", value: formatMoney(refundedSum, currency, locale), icon: "file" },
          { label: "Customers", value: String(new Set(all.map((o) => o.userId)).size), icon: "user" },
        ]}
      />
      <TableCard
        toolbar={
          <ListToolbar
            per={query.per}
            q={query.q}
            searchLabel="Search orders"
            actions={<><div className="w-44"><FilterSelect name="status" label="Status" value={query.filters.status ?? ""} allLabel="All statuses" options={[{ value: "paid", label: "Paid" }, { value: "refunded", label: "Refunded" }]} /></div><ExportCsv filename="refunds" /></>}
          />
        }
        footer={<ListFooter from={from} to={to} total={total} noun="orders" page={page} pages={pages} hrefFor={(p) => listHref(BASE, query, p)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{all.length === 0 ? "No paid orders yet." : "No orders found."}</p> : (
          <table className="w-full text-start text-sm">
            <thead>
              <tr><th className="w-10"><SelectAll label="Select all orders on this page" /></th><th>#</th><th>Status</th><th>Customer</th><th>Total</th><th>Issued date</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const refunded = o.status === "refunded";
                const what = o.kind === "credits" ? `${o.credits ?? 0} credits` : "One backdrop";
                const who = o.name || o.email;
                return (
                  <tr key={o.id} className="align-top">
                    <td><RowTick label={`Select order ${o.id}`} /></td>
                    <td className="text-primary">{numbers.get(o.id) ?? "—"}</td>
                    <td><Badge tone={refunded ? "info" : "success"}>{refunded ? "Refunded" : "Paid"}</Badge></td>
                    <td><PersonCell name={who} line={o.name ? `${what} · ${o.email}` : what} /></td>
                    <td>{formatMoney(o.total, o.currency, locale)}</td>
                    <td>{formatDate(o.createdAt, locale)}</td>
                    <td>
                      {refunded ? null : (
                        <details className="group max-w-xs">
                          <summary className={`${buttonStyles("secondary", "sm")} inline-flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>
                            <Icon name="refund" className="h-4 w-4" />Refund
                          </summary>
                          <div className="mt-3"><RefundForm action={refundOrderAction.bind(null, tenant.id, o.id)} /></div>
                        </details>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableCard>
      <ListForms action={BASE} />
    </div>
  );
}
