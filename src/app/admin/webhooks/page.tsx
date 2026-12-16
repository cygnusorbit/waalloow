import { AddWebhookForm, RemoveEndpoint, ToggleEndpoint } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { listDeliveries, listEndpoints, MAX_ATTEMPTS, WEBHOOK_EVENTS } from "@/core/webhooks/webhooks";

const STATUS = { pending: "Waiting to retry", ok: "Delivered", failed: "Failed" } as const;

export default async function WebhooksPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [endpoints, deliveries, locale] = await Promise.all([listEndpoints(db, tenant.id), listDeliveries(db, tenant.id), getLocale(db, tenant.id)]);
  const url = new Map(endpoints.map((e) => [e.id, e.url]));
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Webhooks</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Send a signed message to your own address when something happens. Each message carries an X-Webhook-Signature header (t=time,v1=HMAC-SHA256 of &quot;time.body&quot; with your signing secret). A failed delivery is tried again {MAX_ATTEMPTS - 1} more times, then marked failed.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Add an endpoint</h2>
        <AddWebhookForm events={Object.entries(WEBHOOK_EVENTS)} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Endpoints</h2>
        {endpoints.length === 0 ? <p className="text-sm text-neutral-600">No endpoints yet.</p> : (
          <table className="w-full max-w-4xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Endpoint URL</th><th className="py-2 pe-4 font-medium">Events</th><th className="py-2 pe-4 font-medium">State</th><th className="py-2 font-medium" /></tr></thead>
            <tbody>
              {endpoints.map((e) => (
                <tr key={e.id} className="border-b border-neutral-100 align-top">
                  <td className="py-2 pe-4 break-all">{e.url}</td><td className="py-2 pe-4">{e.events.split(",").join(", ")}</td><td className="py-2 pe-4">{e.active ? "On" : "Off"}</td>
                  <td className="space-x-3 py-2"><ToggleEndpoint id={e.id} active={e.active} /><RemoveEndpoint id={e.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Delivery log</h2>
        {deliveries.length === 0 ? <p className="text-sm text-neutral-600">Nothing has been sent yet.</p> : (
          <table className="w-full max-w-5xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">When</th><th className="py-2 pe-4 font-medium">Event</th><th className="py-2 pe-4 font-medium">Endpoint URL</th><th className="py-2 pe-4 font-medium">Result</th><th className="py-2 pe-4 font-medium">Tries</th><th className="py-2 font-medium">Detail</th></tr></thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id} className="border-b border-neutral-100 align-top">
                  <td className="py-2 pe-4">{formatDate(d.createdAt, locale, true)}</td><td className="py-2 pe-4">{d.event}</td><td className="py-2 pe-4 break-all">{url.get(d.endpointId) ?? "(removed)"}</td>
                  <td className="py-2 pe-4">{STATUS[d.status]}</td><td className="py-2 pe-4">{d.attempts}</td><td className="py-2">{d.lastError ?? (d.lastStatus ? `HTTP ${d.lastStatus}` : "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
