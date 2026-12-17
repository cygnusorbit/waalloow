import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireStaffAs } from "@/core/auth/require-staff";
import { getDb } from "@/core/db/client";
import { invoices, orders, user } from "@/core/db/schema";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { getRequestTenant } from "@/core/auth/request-context";
import { markPaidAction } from "@/modules/backscreen/admin-actions";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { DELETABLE_ORDER } from "@/core/ops/delete-records";
import { deleteOrderAction } from "@/core/ops/delete-actions";
import { PersonCell } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon, type IconName } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { menuItemClass } from "@/components/ui/menu-styles";
import { PageHeader } from "@/components/ui/page-header";
import { RowMenu } from "@/components/ui/row-menu";
import { StatStrip } from "@/components/ui/stat-strip";
import { TableCard } from "@/components/ui/table-card";

const BASE = "/admin/orders";

/** The round icon in the Status column, and the badge or amount in the Balance column. */
const LOOK: Record<string, { icon: IconName; tile: string; word: string; tone: BadgeTone }> = {
  paid: { icon: "check", tile: "bg-success/16 text-success-ink", word: "Paid", tone: "success" },
  pending: { icon: "clock", tile: "bg-warning/16 text-warning-ink", word: "Pending", tone: "warning" },
  refunded: { icon: "refund", tile: "bg-info/16 text-info-ink", word: "Refunded", tone: "info" },
  failed: { icon: "close", tile: "bg-danger/16 text-danger-ink", word: "Failed", tone: "danger" },
  canceled: { icon: "close", tile: "bg-ink/10 text-muted", word: "Canceled", tone: "neutral" },
};

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireStaffAs(["support", "finance"]);
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [locale, general] = await Promise.all([getLocale(db, tenant.id), getGeneralSettings(db, tenant.id)]);
  const currency = general.currency || "USD";
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["status"]);
  // The Master sees every tenant's orders on purpose (god mode); each action is audited.
  const all = await db
    .select({ id: orders.id, tenantId: orders.tenantId, userId: orders.userId, status: orders.status, kind: orders.kind, credits: orders.credits, total: orders.total, currency: orders.currency, createdAt: orders.createdAt, email: user.email, name: user.name })
    .from(orders)
    .innerJoin(user, eq(user.id, orders.userId))
    .where(admin.master ? undefined : eq(orders.tenantId, tenant.id)) // staff only ever see this site's orders
    .orderBy(desc(orders.createdAt))
    .limit(20000);
  const numbers = new Map((await db.select({ orderId: invoices.orderId, number: invoices.number }).from(invoices)).map((i) => [i.orderId, i.number]));
  const shown = all.filter((r) => (!query.filters.status || r.status === query.filters.status) && matchesSearch(query.q, r.email, r.name, numbers.get(r.id)));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  const sum = (status: string) => all.filter((r) => r.status === status && r.currency === currency).reduce((n, r) => n + r.total, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Orders and invoices" description="Every order with its invoice number." />
      <StatStrip
        items={[
          { label: "Customers", value: String(new Set(all.map((r) => r.userId)).size), icon: "user" },
          { label: "Orders", value: String(all.length), icon: "file" },
          { label: "Paid", value: formatMoney(sum("paid"), currency, locale), icon: "check" },
          { label: "Unpaid", value: formatMoney(sum("pending"), currency, locale), icon: "clock" },
        ]}
      />
      <TableCard
        toolbar={
          <ListToolbar
            per={query.per}
            q={query.q}
            searchLabel="Search orders"
            actions={<><div className="w-44"><FilterSelect name="status" label="Status" value={query.filters.status ?? ""} allLabel="All statuses" options={Object.entries(LOOK).map(([value, l]) => ({ value, label: l.word }))} /></div><ExportCsv filename="orders" /></>}
          />
        }
        footer={<ListFooter from={from} to={to} total={total} noun="orders" page={page} pages={pages} hrefFor={(p) => listHref(BASE, query, p)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{all.length === 0 ? "No orders yet." : "No orders found."}</p> : (
          <table className="w-full text-start text-sm">
            <thead>
              <tr><th className="w-10"><SelectAll label="Select all orders on this page" /></th><th>#</th><th>Status</th><th>Customer</th><th>Total</th><th>Issued date</th><th>Balance</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const look = LOOK[r.status] ?? LOOK.pending!;
                const what = r.kind === "credits" ? `${r.credits ?? 0} credits` : "One backdrop";
                const who = r.name || r.email;
                const canMark = admin.master && r.status === "pending";
                const canRefund = admin.master && r.status === "paid";
                const canDelete = admin.master && (DELETABLE_ORDER as readonly string[]).includes(r.status);
                return (
                  <tr key={r.id} className="align-middle">
                    <td><RowTick label={`Select order ${numbers.get(r.id) ?? who}`} /></td>
                    <td className="text-primary">{numbers.get(r.id) ?? "—"}</td>
                    <td><span title={look.word} className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${look.tile}`}><Icon name={look.icon} className="h-4.5 w-4.5" /><span className="sr-only">{look.word}</span></span></td>
                    <td><PersonCell name={who} line={r.name ? `${what} · ${r.email}` : what} /></td>
                    <td>{formatMoney(r.total, r.currency, locale)}</td>
                    <td>{formatDate(r.createdAt, locale)}</td>
                    <td>{r.status === "pending" ? <span className="text-ink">-{formatMoney(r.total, r.currency, locale)}</span> : <Badge tone={look.tone}>{look.word}</Badge>}</td>
                    <td>
                      <div className="flex items-center gap-1">
                      {canMark || canRefund ? (
                        <RowMenu label={`More actions for order ${numbers.get(r.id) ?? who}`}>
                          {canMark ? <form action={markPaidAction.bind(null, r.tenantId, r.id)}><button type="submit" role="menuitem" className={menuItemClass}>Mark paid</button></form> : null}
                          {canRefund ? <Link href="/admin/refunds" role="menuitem" className={menuItemClass}>Refund order</Link> : null}
                        </RowMenu>
                      ) : null}
                      {canDelete ? <ConfirmDelete name={`order ${numbers.get(r.id) ?? who}`} label="Delete order" icon onDelete={deleteOrderAction.bind(null, r.tenantId, r.id)} /> : null}
                      </div>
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
