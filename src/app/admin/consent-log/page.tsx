import { AddSuppressionForm, RemoveSuppressionForm } from "@/components/email-admin-forms";
import { OptinRowActions } from "@/components/optin-row-actions";
import { deleteOptinsAction } from "@/core/email/optin-admin-actions";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listOptins } from "@/core/email/optins";
import { listSuppressions } from "@/core/email/suppression";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { formatDate, getLocale } from "@/core/settings/locale";
import { PersonCell } from "@/components/ui/avatar";
import { BulkDelete } from "@/components/ui/bulk-delete";
import { buttonStyles } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon } from "@/components/ui/icons";
import { ListFooter, ListToolbar } from "@/components/ui/list-parts";
import { checkboxClass } from "@/components/ui/menu-styles";
import { SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { StatStrip } from "@/components/ui/stat-strip";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableCard } from "@/components/ui/table-card";
import { Tabs } from "@/components/ui/tabs";

const BASE = "/admin/consent-log";
const TABS = [{ key: "consent", label: "Consent log" }, { key: "suppression", label: "Suppression list" }] as const;
const REASON: Record<string, string> = { bounce: "Bounced", complaint: "Complaint", manual: "Added by hand" };
const STATES = ["Subscribed", "Pending", "Unsubscribed"];

export default async function ConsentLogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const tab = TABS.find((t) => t.key === params.get("tab"))?.key ?? "consent";
  const query = parseListQuery(params, ["status", "reason"]);
  const [optins, suppressed, locale] = await Promise.all([listOptins(db, tenant.id, 20000), listSuppressions(db, tenant.id), getLocale(db, tenant.id)]);
  const day = (d: Date | null | undefined) => (d ? formatDate(d, locale) : "—");
  const stateOf = (r: (typeof optins)[number]) => (r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending");
  // Keep the tab in every link the list makes (paging, filters, search).
  const q = { ...query, filters: { ...query.filters } };
  const hrefFor = (n: number) => `${listHref(BASE, q, n)}${listHref(BASE, q, n).includes("?") ? "&" : "?"}tab=${tab}`;
  const consentShown = optins.filter((r) => (!query.filters.status || stateOf(r) === query.filters.status) && matchesSearch(query.q, r.email, r.source, r.consentText));
  const suppressedShown = suppressed.filter((s) => (!query.filters.reason || s.reason === query.filters.reason) && matchesSearch(query.q, s.email, s.note));
  const consent = paginate(consentShown, query);
  const view = (r: (typeof optins)[number]) => ({ id: r.id, email: r.email, source: r.source, consentText: r.consentText, hasAccount: Boolean(r.userId), state: stateOf(r), asked: day(r.createdAt), confirmed: day(r.confirmedAt), unsubscribed: day(r.optedOutAt) });
  const supp = paginate(suppressedShown, query);
  return (
    <div className="space-y-6">
      <PageHeader title="Consent log" description="Who agreed to marketing email and the exact wording they saw, and the addresses that never get marketing." />
      <StatStrip
        items={[
          { label: "Consent records", value: String(optins.length), icon: "mail" },
          { label: "Subscribed", value: String(optins.filter((r) => stateOf(r) === "Subscribed").length), icon: "check" },
          { label: "Unsubscribed", value: String(optins.filter((r) => stateOf(r) === "Unsubscribed").length), icon: "close" },
          { label: "Suppressed addresses", value: String(suppressed.length), icon: "user-x" },
        ]}
      />
      <Tabs label="Consent sections" items={TABS.map((t) => ({ label: t.label, href: `${BASE}?tab=${t.key}`, active: t.key === tab }))} />
      {tab === "consent" ? (
        <TableCard
          toolbar={
            <ListToolbar
              per={query.per}
              q={query.q}
              searchLabel="Search consent log"
              lead={<BulkDelete formId="bulk" action={deleteOptinsAction} noun="record" />}
              actions={
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-44"><FilterSelect name="status" label="Status" value={query.filters.status ?? ""} allLabel="All statuses" options={STATES.map((s) => ({ value: s, label: s }))} /></div>
                  <a href="/admin/optins/export" className={buttonStyles("secondary", "md")}><Icon name="download" className="h-4.5 w-4.5" />Export CSV</a>
                </div>
              }
            />
          }
          footer={<ListFooter from={consent.from} to={consent.to} total={consent.total} noun="records" page={consent.page} pages={consent.pages} hrefFor={hrefFor} />}
        >
          {consent.rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{optins.length === 0 ? "No sign-ups with consent yet." : "No records found."}</p> : (
            <table className="w-full text-start text-sm">
              <thead><tr><th className="w-10"><SelectAll form="bulk" label="Select all records on this page" /></th><th>Email</th><th>Status</th><th>Wording shown</th><th>Source</th><th>Asked</th><th>Actions</th></tr></thead>
              <tbody>
                {consent.rows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td><input type="checkbox" name="id" value={r.id} form="bulk" aria-label={`Select ${r.email}`} className={checkboxClass} /></td>
                    <td><PersonCell name={r.email} /></td>
                    <td><StatusBadge status={stateOf(r)} /></td>
                    <td className="min-w-56 max-w-sm">{r.consentText}</td>
                    <td>{r.source}</td>
                    <td className="whitespace-nowrap text-muted">{day(r.createdAt)}</td>
                    <td><OptinRowActions r={view(r)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TableCard>
      ) : (
        <>
          <p className="max-w-2xl text-sm text-muted">Marketing email is never sent to these addresses. Sign-in links and receipts still go out, except to addresses that bounced or complained.</p>
          <details className="group rounded-md bg-card shadow-card">
            <summary className={`${buttonStyles("primary", "sm")} m-4 inline-flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>
              <Icon name="plus" className="h-4 w-4" />Add address
            </summary>
            <div className="px-6 pb-6"><AddSuppressionForm /></div>
          </details>
          <TableCard
            toolbar={
              <ListToolbar
                per={query.per}
                q={query.q}
                searchLabel="Search suppressed addresses"
                actions={<div className="w-44"><FilterSelect name="reason" label="Reason" value={query.filters.reason ?? ""} allLabel="All reasons" options={Object.entries(REASON).map(([value, label]) => ({ value, label }))} /></div>}
              />
            }
            footer={<ListFooter from={supp.from} to={supp.to} total={supp.total} noun="addresses" page={supp.page} pages={supp.pages} hrefFor={hrefFor} />}
          >
            {supp.rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{suppressed.length === 0 ? "No suppressed addresses." : "No addresses found."}</p> : (
              <table className="w-full text-start text-sm">
                <thead><tr><th>Email</th><th>Reason</th><th>Note</th><th>Added</th><th>Actions</th></tr></thead>
                <tbody>
                  {supp.rows.map((s) => (
                    <tr key={s.id} className="align-middle">
                      <td><PersonCell name={s.email} /></td>
                      <td>{REASON[s.reason] ?? s.reason}</td>
                      <td>{s.note ?? ""}</td>
                      <td className="text-muted">{day(s.createdAt)}</td>
                      <td><RemoveSuppressionForm id={s.id} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </TableCard>
        </>
      )}
      <form id="filters" method="get" action={BASE}><input type="hidden" name="tab" value={tab} /></form>
    </div>
  );
}
