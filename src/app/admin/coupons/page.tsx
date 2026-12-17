import { CouponForm } from "@/components/billing-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { deleteCouponAction, setCouponActiveAction } from "@/core/billing/actions";
import { listCoupons } from "@/core/billing/coupons";
import { currencySymbol } from "@/core/plans/price";
import { getMoney } from "@/core/settings/money-format";
import { getDb } from "@/core/db/client";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { formatDate, formatMoney, getLocale } from "@/core/settings/locale";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { menuItemClass } from "@/components/ui/menu-styles";
import { PageHeader } from "@/components/ui/page-header";
import { RowMenu } from "@/components/ui/row-menu";
import { StatStrip } from "@/components/ui/stat-strip";
import { TableCard } from "@/components/ui/table-card";

const BASE = "/admin/coupons";

export default async function CouponsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [locale, money] = await Promise.all([getLocale(db, tenant.id), getMoney(db, tenant.id)]);
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["status"]);
  const all = (await listCoupons(db, tenant.id)).slice().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const now = new Date();
  const stateOf = (c: (typeof all)[number]) => (c.expiresAt && c.expiresAt < now ? "expired" : c.active ? "on" : "off");
  const shown = all.filter((c) => (!query.filters.status || stateOf(c) === query.filters.status) && matchesSearch(query.q, c.code));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  return (
    <div className="space-y-6">
      <PageHeader title="Coupons" description="Customers type a coupon code when they buy a credit pack. Coupons do not apply to subscriptions yet." />
      <StatStrip
        items={[
          { label: "Coupons", value: String(all.length), icon: "file" },
          { label: "On", value: String(all.filter((c) => stateOf(c) === "on").length), icon: "check" },
          { label: "Off or expired", value: String(all.filter((c) => stateOf(c) !== "on").length), icon: "clock" },
          { label: "Times used", value: String(all.reduce((n, c) => n + c.used, 0)), icon: "user" },
        ]}
      />
      <details className="group rounded-md bg-card shadow-card">
        <summary className={`${buttonStyles("primary", "sm")} m-4 inline-flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>
          <Icon name="plus" className="h-4 w-4" />Add coupon
        </summary>
        <div className="px-6 pb-6"><CouponForm symbol={currencySymbol(money.currency, money.format)} currency={money.currency} /></div>
      </details>
      <TableCard
        toolbar={
          <ListToolbar
            per={query.per}
            q={query.q}
            searchLabel="Search coupons"
            actions={<><div className="w-44"><FilterSelect name="status" label="Status" value={query.filters.status ?? ""} allLabel="All statuses" options={[{ value: "on", label: "On" }, { value: "off", label: "Off" }, { value: "expired", label: "Expired" }]} /></div><ExportCsv filename="coupons" /></>}
          />
        }
        footer={<ListFooter from={from} to={to} total={total} noun="coupons" page={page} pages={pages} hrefFor={(p) => listHref(BASE, query, p)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{all.length === 0 ? "No coupons yet." : "No coupons found."}</p> : (
          <table className="w-full text-start text-sm">
            <thead>
              <tr><th className="w-10"><SelectAll label="Select all coupons on this page" /></th><th>Code</th><th>Discount</th><th>Used</th><th>Last day</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const state = stateOf(c);
                return (
                  <tr key={c.id} className="align-middle">
                    <td><RowTick label={`Select coupon ${c.code}`} /></td>
                    <td className="font-mono">{c.code}</td>
                    <td>{c.kind === "percent" ? `${c.value}%` : formatMoney(c.value, c.currency ?? "USD", locale)}</td>
                    <td>{c.used}{c.maxUses !== null ? ` of ${c.maxUses}` : ""}</td>
                    <td>{c.expiresAt ? formatDate(c.expiresAt, locale) : "None"}</td>
                    <td><Badge tone={state === "on" ? "success" : state === "off" ? "neutral" : "warning"}>{state === "on" ? "On" : state === "off" ? "Off" : "Expired"}</Badge></td>
                    <td>
                      <div className="flex items-center gap-1">
                        <ConfirmDelete name={c.code} label="Delete coupon" icon onDelete={deleteCouponAction.bind(null, c.id)} />
                        <RowMenu label={`More actions for coupon ${c.code}`}>
                          <form action={setCouponActiveAction.bind(null, c.id, !c.active)}><button type="submit" role="menuitem" className={menuItemClass}>{c.active ? "Turn off" : "Turn on"}</button></form>
                        </RowMenu>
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
