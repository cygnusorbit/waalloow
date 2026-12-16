import { AddWebhookForm, RemoveEndpoint, ToggleEndpoint } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { listDeliveries, listEndpoints, MAX_ATTEMPTS, WEBHOOK_EVENTS } from "@/core/webhooks/webhooks";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

const STATUS = { pending: "Waiting to retry", ok: "Delivered", failed: "Failed" } as const;

export default async function WebhooksPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [endpoints, deliveries, locale] = await Promise.all([listEndpoints(db, tenant.id), listDeliveries(db, tenant.id), getLocale(db, tenant.id)]);
  const url = new Map(endpoints.map((e) => [e.id, e.url]));
  return (
    <div className="space-y-10">
      <PageHeader title="Webhooks" description={<>Send a signed message to your own address when something happens. Each message carries an X-Webhook-Signature header (t=time,v1=HMAC-SHA256 of &quot;time.body&quot; with your signing secret). A failed delivery is tried again {MAX_ATTEMPTS - 1} more times, then marked failed.</>} />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Add an endpoint</h2>
        <AddWebhookForm events={Object.entries(WEBHOOK_EVENTS)} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Endpoints</h2>
        {endpoints.length === 0 ? <p className="text-sm text-neutral-600">No endpoints yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Endpoint URL</th><th>Events</th><th>State</th><th /></tr></thead>
            <tbody>
              {endpoints.map((e) => (
                <tr key={e.id} className="border-b border-neutral-100 align-top">
                  <td className="break-all">{e.url}</td><td>{e.events.split(",").join(", ")}</td><td><StatusBadge status={e.active ? "On" : "Off"} /></td>
                  <td className="space-x-3"><ToggleEndpoint id={e.id} active={e.active} /><RemoveEndpoint id={e.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Delivery log</h2>
        {deliveries.length === 0 ? <p className="text-sm text-neutral-600">Nothing has been sent yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>When</th><th>Event</th><th>Endpoint URL</th><th>Result</th><th>Tries</th><th>Detail</th></tr></thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id} className="border-b border-neutral-100 align-top">
                  <td>{formatDate(d.createdAt, locale, true)}</td><td>{d.event}</td><td className="break-all">{url.get(d.endpointId) ?? "(removed)"}</td>
                  <td><StatusBadge status={d.status} label={STATUS[d.status]} /></td><td>{d.attempts}</td><td>{d.lastError ?? (d.lastStatus ? `HTTP ${d.lastStatus}` : "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
