import Link from "next/link";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getRequestTenant } from "@/core/auth/request-context";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { deleteTenantAction, deleteTenantAnywayAction } from "@/core/tenants/delete-actions";
import { listTenants } from "@/core/tenants/tenants";
import { renewalsDue } from "@/core/tenants/renewals";
import { PersonCell } from "@/components/ui/avatar";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon, type IconName } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableCard } from "@/components/ui/table-card";

const TYPE: Record<string, { label: string; icon: IconName; tone: string }> = {
  platform: { label: "Platform", icon: "home", tone: "text-primary" },
  direct: { label: "Direct", icon: "user", tone: "text-success-ink" },
  enterprise: { label: "Enterprise", icon: "building", tone: "text-danger-ink" },
  white_label: { label: "White Label", icon: "palette", tone: "text-info-ink" },
};
const BASE = "/admin/tenants";
const iconButton = "inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none";
const word = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

export default async function TenantsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["type", "state"]);
  const [list, locale] = await Promise.all([listTenants(db), getLocale(db, tenant.id)]);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "—");
  const states = [...new Set(list.map((t) => t.status))];
  const renewing = renewalsDue(list.map((t) => ({ tenantId: t.id, name: t.name, renewsAt: t.contract?.renewsAt ?? null, status: t.status })), new Date());
  const shown = list.filter((t) =>
    (!query.filters.type || t.type === query.filters.type) &&
    (!query.filters.state || t.status === query.filters.state) &&
    matchesSearch(query.q, t.name, ...t.domains));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  return (
    <div className="space-y-6">
      <PageHeader title="Tenants" description="Every business that runs on this platform. Open one to see its contract, domains and settings." />
      <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="building" tone="primary" label="Tenants" value={String(list.length)} note={`${list.filter((t) => t.type === "white_label").length} White Label · ${list.filter((t) => t.type === "enterprise").length} Enterprise`} />
        <StatCard icon="user-check" tone="success" label="Active" value={String(list.filter((t) => t.status === "active").length)} note="Running now" />
        <StatCard icon="user-x" tone="danger" label="Not active" value={String(list.filter((t) => t.status !== "active").length)} note="Suspended or closed" />
      </dl>
      {renewing.length > 0 ? (
        <section role="status" className="space-y-2 rounded-md border border-warning-ink/40 bg-warning-ink/10 p-4 text-[0.9375rem] text-ink">
          <h2 className="font-medium">Renewing soon</h2>
          <ul className="space-y-1">
            {renewing.map((r) => (
              <li key={r.tenantId}><Link href={`${BASE}/${r.tenantId}`} className="underline">{r.name}</Link> · {day(r.renewsAt)} · {r.daysLeft < 0 ? `${-r.daysLeft} days overdue` : r.daysLeft === 0 ? "today" : `in ${r.daysLeft} days`}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <TableCard
        title="Filters"
        filters={
          <div className="grid gap-4 md:grid-cols-3">
            <FilterSelect name="type" label="Type" value={query.filters.type ?? ""} allLabel="All types" options={Object.entries(TYPE).map(([value, t]) => ({ value, label: t.label }))} />
            <FilterSelect name="state" label="State" value={query.filters.state ?? ""} allLabel="All states" options={states.map((s) => ({ value: s, label: word(s) }))} />
          </div>
        }
        toolbar={<ListToolbar per={query.per} q={query.q} searchLabel="Search tenants" actions={<><ExportCsv filename="tenants" /><Link href="/admin/tenants/new" className={buttonStyles("primary", "md")}><Icon name="plus" className="h-4.5 w-4.5" />Create tenant</Link></>} />}
        footer={<ListFooter from={from} to={to} total={total} noun="tenants" page={page} pages={pages} hrefFor={(p) => listHref(BASE, query, p)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No tenants found.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th className="w-10"><SelectAll label="Select all tenants on this page" /></th><th>Tenant</th><th>Type</th><th>State</th><th>Renews</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((t) => {
                const type = TYPE[t.type] ?? { label: word(t.type), icon: "building" as IconName, tone: "text-muted" };
                return (
                  <tr key={t.id} className="align-middle">
                    <td><RowTick label={`Select ${t.name}`} /></td>
                    <td><PersonCell name={t.name} line={t.domains.join(", ") || undefined} /></td>
                    <td><span className="inline-flex items-center gap-2"><span className={type.tone}><Icon name={type.icon} /></span>{type.label}</span></td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="text-muted">{day(t.contract?.renewsAt)}</td>
                    <td>
                      {t.type === "platform" ? <span className="text-xs text-muted">This site</span> : (
                        <div className="flex items-center gap-1">
                          <ConfirmDelete name={t.name} label="Delete tenant" icon confirmText={t.name} onDelete={deleteTenantAction.bind(null, t.id)} onForce={deleteTenantAnywayAction.bind(null, t.id)} forceWarning="Its data goes with it. A copy is not kept." />
                          <Link href={`${BASE}/${t.id}`} aria-label={`Open ${t.name}`} title="Open" className={iconButton}><Icon name="eye" /></Link>
                        </div>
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
