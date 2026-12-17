import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { OptinRowActions } from "@/components/optin-row-actions";
import { deleteOptinsAction } from "@/core/email/optin-admin-actions";
import { listOptins } from "@/core/email/optins";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { formatDate, getLocale } from "@/core/settings/locale";
import { PersonCell } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { BulkDelete } from "@/components/ui/bulk-delete";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { checkboxClass } from "@/components/ui/menu-styles";
import { SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableCard } from "@/components/ui/table-card";

const BASE = "/admin/optins";
const STATES = ["Subscribed", "Pending", "Unsubscribed"];

export default async function OptinsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["status", "source"]);
  const [all, locale] = await Promise.all([listOptins(db, tenant.id, 20000), getLocale(db, tenant.id)]);
  const stateOf = (r: (typeof all)[number]) => (r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending");
  const active = all.filter((r) => stateOf(r) === "Subscribed").length;
  const pending = all.filter((r) => stateOf(r) === "Pending").length;
  const sources = [...new Set(all.map((r) => r.source))].sort();
  const shown = all.filter((r) =>
    (!query.filters.status || stateOf(r) === query.filters.status) &&
    (!query.filters.source || r.source === query.filters.source) &&
    matchesSearch(query.q, r.email, r.source));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "—");
  const view = (r: (typeof all)[number]) => ({ id: r.id, email: r.email, source: r.source, consentText: r.consentText, hasAccount: Boolean(r.userId), state: stateOf(r), asked: day(r.createdAt), confirmed: day(r.confirmedAt), unsubscribed: day(r.optedOutAt) });
  return (
    <div className="space-y-6">
      <PageHeader title="Subscribers" description="Only subscribed people get marketing or go to GoHighLevel. Pending people have not clicked the first sign-in link yet." />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="mail" tone="primary" label="Latest sign-ups" value={String(all.length)} />
        <StatCard icon="check" tone="success" label="Subscribed" value={String(active)} />
        <StatCard icon="bolt" tone="warning" label="Waiting for the first link click" value={String(pending)} />
        <StatCard icon="close" tone="danger" label="Unsubscribed" value={String(all.length - active - pending)} />
      </dl>
      <TableCard
        title="Filters"
        filters={
          <div className="grid gap-4 md:grid-cols-3">
            <FilterSelect name="status" label="Status" value={query.filters.status ?? ""} allLabel="All statuses" options={STATES.map((s) => ({ value: s, label: s }))} />
            <FilterSelect name="source" label="Source" value={query.filters.source ?? ""} allLabel="All sources" options={sources.map((s) => ({ value: s, label: s }))} />
          </div>
        }
        toolbar={<ListToolbar per={query.per} q={query.q} searchLabel="Search subscribers" lead={<BulkDelete formId="bulk" action={deleteOptinsAction} noun="subscriber" />} actions={<a href="/admin/optins/export" className={buttonStyles("secondary", "md")}><Icon name="download" className="h-4.5 w-4.5" />Export CSV</a>} />}
        footer={<ListFooter from={from} to={to} total={total} noun="subscribers" page={page} pages={pages} hrefFor={(p) => listHref(BASE, query, p)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{all.length === 0 ? "No sign-ups with consent yet." : "No subscribers found."}</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th className="w-10"><SelectAll form="bulk" label="Select all subscribers on this page" /></th><th>Email</th><th>Status</th><th>Source</th><th>Date</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="align-middle">
                  <td><input type="checkbox" name="id" value={r.id} form="bulk" aria-label={`Select ${r.email}`} className={checkboxClass} /></td>
                  <td><PersonCell name={r.email} /></td>
                  <td><StatusBadge status={stateOf(r)} /></td>
                  <td>{r.source}</td>
                  <td className="text-muted">{formatDate(r.createdAt, locale)}</td>
                  <td><OptinRowActions r={view(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
      <ListForms action={BASE} />
    </div>
  );
}
