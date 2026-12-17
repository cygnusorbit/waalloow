import { ModulesForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";
import { listTenants } from "@/core/tenants/tenants";
import { listModuleStates } from "@/core/tenants/modules";
import { modules } from "@/registry";
import { buttonStyles } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Icon } from "@/components/ui/icons";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { ExportCsv } from "@/components/ui/export-csv";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { PageHeader } from "@/components/ui/page-header";
import { StatStrip } from "@/components/ui/stat-strip";
import { TableCard } from "@/components/ui/table-card";

const BASE = "/admin/modules";

export default async function ModuleRegistryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const db = getDb();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) params.append(k, x);
  const query = parseListQuery(params, ["type"]);
  const all = (await listTenants(db)).filter((t) => t.status !== "terminated");
  const types = [...new Set(all.map((t) => t.type))].sort();
  const keys = modules.map((m) => m.key);
  const shown = all.filter((t) => (!query.filters.type || t.type === query.filters.type) && matchesSearch(query.q, t.name, t.type));
  const { rows: pageRows, total, page, pages, from, to } = paginate(shown, query);
  // Switch states are worked out only for the tenants on this page, not for every tenant.
  const rows = await Promise.all(pageRows.map(async (t) => ({ t, states: await listModuleStates(db, t.id, keys) })));
  return (
    <div className="space-y-6">
      <PageHeader title="Module registry" description="The modules this platform offers, and which tenants have them on. A switch here is a tenant setting; a tenant under White Label or Enterprise can never have more than its parent." />
      <StatStrip
        items={[
          { label: "Modules", value: String(modules.length), icon: "grid" },
          { label: "Menu items", value: String(modules.reduce((n, m) => n + m.menu.length, 0)), icon: "menu" },
          { label: "Tenants", value: String(all.length), icon: "building" },
          { label: "Tenant types", value: String(types.length), icon: "users" },
        ]}
      />
      <TableCard title="Modules on this platform">
        <table className="w-full text-start text-sm">
          <thead><tr><th>Module</th><th>Version</th><th>Menu items</th></tr></thead>
          <tbody>
            {modules.map((m) => <tr key={m.key}><td>{m.name}</td><td>{m.version}</td><td>{m.menu.length}</td></tr>)}
          </tbody>
        </table>
      </TableCard>
      <TableCard
        title="Modules per tenant"
        toolbar={
          <ListToolbar
            per={query.per}
            q={query.q}
            searchLabel="Search tenants"
            actions={<><div className="w-44"><FilterSelect name="type" label="Type" value={query.filters.type ?? ""} allLabel="All types" options={types.map((x) => ({ value: x, label: x }))} /></div><ExportCsv filename="module-tenants" /></>}
          />
        }
        footer={<ListFooter from={from} to={to} total={total} noun="tenants" page={page} pages={pages} hrefFor={(n) => listHref(BASE, query, n)} />}
      >
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{all.length === 0 ? "No tenants yet." : "No tenants found."}</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th className="w-10"><SelectAll label="Select all tenants on this page" /></th><th>Tenant</th><th>Type</th><th>Modules on</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map(({ t, states }) => (
                <tr key={t.id} className="align-top">
                    <td><RowTick label={`Select ${t.name}`} /></td>
                  <td className="font-medium text-ink">{t.name}</td>
                  <td className="text-muted">{t.type}</td>
                  <td>{states.filter((s) => s.enabled).length} of {modules.length}</td>
                  <td>
                    <details className="group max-w-sm">
                      <summary className={`${buttonStyles("secondary", "sm")} inline-flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>
                        <Icon name="settings" className="h-4 w-4" />Switches
                      </summary>
                      <div className="mt-3">
                        <ModulesForm
                          title={t.name}
                          subtitle={t.type}
                          tenantId={t.id}
                          rows={modules.map((m) => ({ key: m.key, name: m.name, enabled: states.find((s) => s.key === m.key)?.enabled ?? false }))}
                        />
                      </div>
                    </details>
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
