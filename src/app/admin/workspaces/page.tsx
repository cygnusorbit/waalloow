import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { listAllWorkspaces } from "@/core/workspaces/workspaces";

export const metadata = { title: "Workspaces · WaallooW admin" };

export default async function WorkspacesPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const locale = await getLocale(db, tenant.id);
  const rows = await listAllWorkspaces(db, tenant.id);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Workspaces</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Every customer gets a workspace the first time they open the app. Team plans (an entitlement named team.seats) let the owner invite people.</p>
      </div>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No workspaces yet.</p> : (
        <table className="w-full max-w-4xl text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-xs uppercase text-neutral-500"><th className="py-2 pe-4">Workspace</th><th className="py-2 pe-4">Owner</th><th className="py-2 pe-4">Members</th><th className="py-2">Created</th></tr></thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.id} className="border-b border-neutral-100"><td className="py-2 pe-4">{w.name}</td><td className="py-2 pe-4">{w.ownerEmail ?? ""}</td><td className="py-2 pe-4">{w.members}</td><td className="py-2">{formatDate(w.createdAt, locale)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
