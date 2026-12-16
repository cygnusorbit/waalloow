import { CreateKeyForm, RevokeKey } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { API_SCOPES, listApiKeys } from "@/core/apikeys/apikeys";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";

export default async function ApiKeysPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [keys, locale] = await Promise.all([listApiKeys(db, tenant.id), getLocale(db, tenant.id)]);
  const day = (d: Date | null) => (d ? formatDate(d, locale, true) : "Never");
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">API keys and MCP</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">A key lets another program read your data. Send it as <code>Authorization: Bearer YOUR_KEY</code> to <code>/api/v1/me</code>, <code>/api/v1/backdrops</code> or <code>/api/v1/orders</code>. Keys are read-only, limited to 120 requests a minute, and shown once.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Create a key</h2>
        <CreateKeyForm scopes={Object.entries(API_SCOPES)} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Keys</h2>
        {keys.length === 0 ? <p className="text-sm text-neutral-600">No keys yet.</p> : (
          <table className="w-full max-w-4xl text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Name</th><th className="py-2 pe-4 font-medium">Starts with</th><th className="py-2 pe-4 font-medium">May do</th><th className="py-2 pe-4 font-medium">Last used</th><th className="py-2 pe-4 font-medium">State</th><th className="py-2 font-medium" /></tr></thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-b border-neutral-100">
                  <td className="py-2 pe-4">{k.name}</td><td className="py-2 pe-4 font-mono">{k.prefix}…</td><td className="py-2 pe-4">{k.scopes.split(",").join(", ")}</td><td className="py-2 pe-4">{day(k.lastUsedAt)}</td>
                  <td className="py-2 pe-4">{k.revokedAt ? "Revoked" : "Active"}</td><td className="py-2">{k.revokedAt ? null : <RevokeKey id={k.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">MCP</h2>
        <p className="max-w-xl text-sm text-neutral-600">An MCP server for these keys comes later. Until then the read-only API above is the way in.</p>
      </section>
    </div>
  );
}
