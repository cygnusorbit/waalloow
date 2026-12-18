import Link from "next/link";
import { CreatePageForm } from "@/components/create-page-form";
import { requireStaffView } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { deletePageAction } from "@/core/pages/actions";
import { listPages } from "@/core/pages/service";
import { formatDate, getLocale } from "@/core/settings/locale";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { StatStrip } from "@/components/ui/stat-strip";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableCard } from "@/components/ui/table-card";

const BASE = "/admin/pages";

export default async function PagesAdmin({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaffView("admin.pages");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["status"]);
  const [all, locale] = await Promise.all([listPages(db, tenant.id), getLocale(db, tenant.id)]);
  const live = all.filter((x) => x.published).length;
  const shown = all.filter((x) => (!query.filters.status || (query.filters.status === "live") === x.published) && matchesSearch(query.q, x.title, x.slug));
  const { rows, total, page, pages, from, to } = paginate(shown, query);
  return (
    <div className="space-y-6">
      <PageHeader title="Pages" description="Pages on this site at /address. A draft is not visible to visitors until it is published." />
      <StatStrip
        items={[
          { label: "Pages", value: String(all.length), icon: "file" },
          { label: "Live", value: String(live), icon: "check" },
          { label: "Drafts", value: String(all.length - live), icon: "clock" },
          { label: "Last updated", value: all[0] ? formatDate(all[0].updatedAt, locale) : "—", icon: "bolt" },
        ]}
      />
      <details className="group rounded-md bg-card shadow-card">
        <summary className={`${buttonStyles("primary", "sm")} m-4 inline-flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>
          <Icon name="plus" className="h-4 w-4" />Add page
        </summary>
        <div className="px-6 pb-6"><CreatePageForm /></div>
      </details>
      <TableCard
        toolbar={
          <ListToolbar
            per={query.per}
            q={query.q}
            searchLabel="Search pages"
            actions={<><div className="w-44"><FilterSelect name="status" label="Status" value={query.filters.status ?? ""} allLabel="All statuses" options={[{ value: "live", label: "Live" }, { value: "draft", label: "Draft" }]} /></div><ExportCsv filename="pages" /></>}
          />
        }
        footer={<ListFooter from={from} to={to} total={total} noun="pages" page={page} pages={pages} hrefFor={(n) => listHref(BASE, query, n)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{all.length === 0 ? "No pages yet." : "No pages found."}</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th className="w-10"><SelectAll label="Select all pages on this page" /></th><th>Title</th><th>Address</th><th>Status</th><th>Last updated</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="align-middle">
                    <td><RowTick label={`Select ${p.title}`} /></td>
                  <td><Link href={`/admin/pages/${p.id}`} className="font-medium text-ink hover:text-primary">{p.title}</Link></td>
                  <td className="font-mono text-muted">/{p.slug}</td>
                  <td><StatusBadge status={p.published ? "active" : "off"} label={p.published ? "Live" : "Draft"} /></td>
                  <td className="whitespace-nowrap text-muted">{formatDate(p.updatedAt, locale)}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <ConfirmDelete name={p.title} label="Delete page" icon onDelete={deletePageAction.bind(null, p.id)} />
                      <ButtonLink href={`/admin/pages/${p.id}`} variant="secondary" size="sm">Edit</ButtonLink>
                    </div>
                  </td>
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
