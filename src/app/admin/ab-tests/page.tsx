import { KeepVariant } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listRules, ruleStats } from "@/core/engage/notifications";
import { removeRuleAction } from "@/core/engage/stage5-actions";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";

export default async function AbTestsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const tests = (await listRules(db, tenant.id)).filter((r) => r.variants.length > 1);
  const stats = await Promise.all(tests.map((r) => ruleStats(db, tenant.id, r)));
  return (
    <div className="space-y-6">
      <PageHeader title="A/B Results" description="A rule on the A/B notifications page with two or more messages is a test. Each person always sees the same message. Counts are views, clicks and closes of the banner. Keep a message to end the test, or delete the test." />
      {tests.length === 0 ? (
        <Card><CardBody><p className="text-[0.9375rem] text-muted">No tests yet. Add a rule with a Message B.</p></CardBody></Card>
      ) : tests.map((r, i) => (
        <TableCard key={r.id} title={r.name} subtitle={r.enabled ? "On" : "Off"} actions={<ConfirmDelete name={r.name} label="Delete test" warning="Its notification rule and counts go with it." onDelete={removeRuleAction.bind(null, r.id)} />}>
          <table className="w-full text-start text-sm">
            <thead><tr><th>Message</th><th>Views</th><th>Clicks</th><th>Click rate</th><th>Closed</th><th /></tr></thead>
            <tbody>
              {(stats[i] ?? []).map((v) => (
                <tr key={v.key} className="align-top">
                  <td><span className="font-medium uppercase">{v.key}</span> {v.text}</td><td>{v.views}</td><td>{v.clicks}</td><td>{v.clickRate}%</td><td>{v.dismissals}</td>
                  <td><KeepVariant id={r.id} variantKey={v.key} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      ))}
    </div>
  );
}
