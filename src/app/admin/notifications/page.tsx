import { RuleForm, RuleRemove, RuleSwitch } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { AUDIENCES, listRules, TRIGGERS } from "@/core/engage/notifications";

export default async function UpgradeNotificationsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const rules = await listRules(getDb(), tenant.id);
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Upgrade notifications</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Banners at the top of the customer area, shown to the people you choose. A person sees one at a time, can close it, and does not see it again until the &ldquo;show again after&rdquo; time has passed. Billing and security messages are not sent from here. Email is not available yet.</p>
      </div>
      {rules.length === 0 ? <p className="text-sm text-neutral-600">No rules yet.</p> : (
        <table className="w-full max-w-4xl text-start text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Rule</th><th className="py-2 pe-4 font-medium">Who</th><th className="py-2 pe-4 font-medium">When</th><th className="py-2 pe-4 font-medium">Messages</th><th className="py-2 pe-4 font-medium">State</th><th className="py-2 font-medium" /></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100 align-top">
                <td className="py-2 pe-4">{r.name}</td>
                <td className="py-2 pe-4">{AUDIENCES[r.audience]}</td>
                <td className="py-2 pe-4">{TRIGGERS[r.trigger]}{r.trigger === "always" ? "" : ` (${r.triggerValue})`}</td>
                <td className="py-2 pe-4">{r.variants.length}</td>
                <td className="py-2 pe-4">{r.enabled ? "On" : "Off"}</td>
                <td className="space-x-3 py-2"><RuleSwitch id={r.id} enabled={r.enabled} /><RuleRemove id={r.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Add a rule</h2>
        <RuleForm audiences={Object.entries(AUDIENCES)} triggers={Object.entries(TRIGGERS)} />
      </section>
    </div>
  );
}
