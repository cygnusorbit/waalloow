import { AddWebhookForm, RemoveEndpoint, ToggleEndpoint } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { listDeliveries, listEndpoints, MAX_ATTEMPTS, WEBHOOK_EVENTS } from "@/core/webhooks/webhooks";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableCard } from "@/components/ui/table-card";
import { DataList } from "@/components/ui/data-list";
import { paramsOf } from "@/core/list-query";

const STATUS = { pending: "Waiting to retry", ok: "Delivered", failed: "Failed" } as const;
const EMPTY = "px-6 py-5 text-[0.9375rem] text-muted";

export default async function WebhooksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMaster();
  const search = paramsOf(await searchParams);
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [endpoints, deliveries, locale] = await Promise.all([listEndpoints(db, tenant.id), listDeliveries(db, tenant.id), getLocale(db, tenant.id)]);
  const url = new Map(endpoints.map((e) => [e.id, e.url]));
  return (
    <div className="space-y-6">
      <PageHeader title="Webhooks" description={<>Send a signed message to your own address when something happens. Each message carries an X-Webhook-Signature header (t=time,v1=HMAC-SHA256 of &quot;time.body&quot; with your signing secret). A failed delivery is tried again {MAX_ATTEMPTS - 1} more times, then marked failed.</>} />
      <Card>
        <CardHeader title="Add an endpoint" />
        <CardBody className="pt-0"><AddWebhookForm events={Object.entries(WEBHOOK_EVENTS)} /></CardBody>
      </Card>
      <TableCard title="Endpoints">
        {endpoints.length === 0 ? <p className={EMPTY}>No endpoints yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Endpoint URL</th><th>Events</th><th>State</th><th /></tr></thead>
            <tbody>
              {endpoints.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="break-all">{e.url}</td><td>{e.events.split(",").join(", ")}</td><td><StatusBadge status={e.active ? "On" : "Off"} /></td>
                  <td className="space-x-3"><ToggleEndpoint id={e.id} active={e.active} /><RemoveEndpoint id={e.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
      <DataList
        base="/admin/webhooks" search={search} title="Delivery log" noun="deliveries" searchLabel="Search deliveries" filename="webhook-deliveries" empty="Nothing has been sent yet."
        rows={deliveries} rowKey={(d) => d.id} rowLabel={(d) => `${d.event} delivery`}
        searchText={(d) => [d.event, url.get(d.endpointId), STATUS[d.status], d.lastError]}
        columns={[
          { head: "When", cell: (d) => formatDate(d.createdAt, locale, true) },
          { head: "Event", cell: (d) => d.event },
          { head: "Endpoint URL", className: "break-all", cell: (d) => url.get(d.endpointId) ?? "(removed)" },
          { head: "Result", cell: (d) => <StatusBadge status={d.status} label={STATUS[d.status]} /> },
          { head: "Tries", cell: (d) => String(d.attempts) },
          { head: "Detail", cell: (d) => d.lastError ?? (d.lastStatus ? `HTTP ${d.lastStatus}` : "") },
        ]}
      />
    </div>
  );
}
