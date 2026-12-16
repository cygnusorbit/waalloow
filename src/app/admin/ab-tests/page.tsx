import { KeepVariant } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listRules, ruleStats } from "@/core/engage/notifications";

export default async function AbTestsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const tests = (await listRules(db, tenant.id)).filter((r) => r.variants.length > 1);
  const stats = await Promise.all(tests.map((r) => ruleStats(db, tenant.id, r)));
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">A/B tests</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">A rule on the Upgrade notifications page with two or more messages is a test. Each person always sees the same message. Counts are views, clicks and closes of the banner. Keep a message to end the test.</p>
      </div>
      {tests.length === 0 ? <p className="text-sm text-neutral-600">No tests yet. Add a rule with a Message B.</p> : tests.map((r, i) => (
        <section key={r.id} className="max-w-3xl space-y-2">
          <h2 className="text-lg font-semibold">{r.name} <span className="text-sm font-normal text-neutral-500">({r.enabled ? "on" : "off"})</span></h2>
          <table className="w-full text-start text-sm">
            <thead><tr className="border-b border-neutral-200 text-neutral-500"><th className="py-2 pe-4 font-medium">Message</th><th className="py-2 pe-4 font-medium">Views</th><th className="py-2 pe-4 font-medium">Clicks</th><th className="py-2 pe-4 font-medium">Click rate</th><th className="py-2 pe-4 font-medium">Closed</th><th className="py-2 font-medium" /></tr></thead>
            <tbody>
              {(stats[i] ?? []).map((v) => (
                <tr key={v.key} className="border-b border-neutral-100 align-top">
                  <td className="py-2 pe-4"><span className="font-medium uppercase">{v.key}</span> {v.text}</td><td className="py-2 pe-4">{v.views}</td><td className="py-2 pe-4">{v.clicks}</td><td className="py-2 pe-4">{v.clickRate}%</td><td className="py-2 pe-4">{v.dismissals}</td>
                  <td className="py-2"><KeepVariant id={r.id} variantKey={v.key} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
