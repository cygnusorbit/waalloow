import { ModulesForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { listTenants } from "@/core/tenants/tenants";
import { listModuleStates } from "@/core/tenants/modules";
import { modules } from "@/registry";

export default async function ModuleRegistryPage() {
  await requireMaster();
  const db = getDb();
  const tenantList = (await listTenants(db)).filter((t) => t.status !== "terminated");
  const keys = modules.map((m) => m.key);
  const rows = await Promise.all(tenantList.map(async (t) => ({ t, states: await listModuleStates(db, t.id, keys) })));
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Module registry</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">The modules this platform offers, and which tenants have them on. A switch here is a tenant setting; a tenant under White Label or Enterprise can never have more than its parent.</p>
      </div>
      <table className="w-full max-w-xl text-start text-sm">
        <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Module</th><th className="py-2 pe-4 font-medium">Version</th><th className="py-2 font-medium">Menu items</th></tr></thead>
        <tbody>
          {modules.map((m) => <tr key={m.key} className="border-b border-neutral-100"><td className="py-2 pe-4">{m.name}</td><td className="py-2 pe-4">{m.version}</td><td className="py-2">{m.menu.length}</td></tr>)}
        </tbody>
      </table>
      {rows.map(({ t, states }) => (
        <section key={t.id} className="space-y-3">
          <h2 className="font-medium">{t.name} <span className="text-xs font-normal text-neutral-500">{t.type}</span></h2>
          <ModulesForm tenantId={t.id} rows={modules.map((m) => ({ key: m.key, name: m.name, enabled: states.find((s) => s.key === m.key)?.enabled ?? false }))} />
        </section>
      ))}
    </div>
  );
}
