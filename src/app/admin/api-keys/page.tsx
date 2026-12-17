import { CreateKeyForm, RevokeKey } from "@/components/ops-forms";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { deleteApiKeyAction } from "@/core/ops/delete-actions";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { API_SCOPES, listApiKeys } from "@/core/apikeys/apikeys";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";

export default async function ApiKeysPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const search = paramsOf(await searchParams);
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [keys, locale] = await Promise.all([listApiKeys(db, tenant.id), getLocale(db, tenant.id)]);
  const day = (d: Date | null) => (d ? formatDate(d, locale, true) : "Never");
  return (
    <div className="space-y-6">
      <PageHeader title="API keys and MCP" description={<>A key lets another program read your data. Send it as <code>Authorization: Bearer YOUR_KEY</code> to <code>/api/v1/me</code>, <code>/api/v1/backdrops</code> or <code>/api/v1/orders</code>. Keys are read-only, limited to 120 requests a minute, and shown once.</>} />
      <Card>
        <CardHeader title="Create a key" />
        <CardBody className="pt-0"><CreateKeyForm scopes={Object.entries(API_SCOPES)} /></CardBody>
      </Card>
      <DataList
        base="/admin/api-keys" search={search} title="Keys" noun="keys" searchLabel="Search keys" filename="api-keys" empty="No keys yet."
        rows={keys} rowKey={(k) => k.id} rowLabel={(k) => k.name} searchText={(k) => [k.name, k.prefix, k.scopes]}
        columns={[
          { head: "Name", cell: (k) => k.name },
          { head: "Starts with", className: "font-mono", cell: (k) => `${k.prefix}…` },
          { head: "May do", cell: (k) => k.scopes.split(",").join(", ") },
          { head: "Last used", cell: (k) => day(k.lastUsedAt) },
          { head: "State", cell: (k) => <StatusBadge status={k.revokedAt ? "Revoked" : "Active"} /> },
          { head: "Actions", actions: true, cell: (k) => (k.revokedAt ? <ConfirmDelete name={k.name} label="Delete key" icon onDelete={deleteApiKeyAction.bind(null, k.id)} /> : <RevokeKey id={k.id} />) },
        ]}
      />
      <Card>
        <CardHeader title="MCP" subtitle="An MCP server for these keys comes later. Until then the read-only API above is the way in." />
      </Card>
    </div>
  );
}
