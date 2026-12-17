import { RuleForm, RuleRemove, RuleSwitch } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { AUDIENCES, listRules, TRIGGERS } from "@/core/engage/notifications";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableCard } from "@/components/ui/table-card";

export default async function UpgradeNotificationsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const rules = await listRules(getDb(), tenant.id);
  return (
    <div className="space-y-6">
      <PageHeader title="A/B notifications" description={<>Banners at the top of the customer area, shown to the people you choose. A person sees one at a time, can close it, and does not see it again until the &ldquo;show again after&rdquo; time has passed. Billing and security messages are not sent from here. Email is not available yet.</>} />
      <TableCard title="Rules">
        {rules.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No rules yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Rule</th><th>Who</th><th>When</th><th>Messages</th><th>State</th><th /></tr></thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="align-top">
                  <td>{r.name}</td>
                  <td>{AUDIENCES[r.audience]}</td>
                  <td>{TRIGGERS[r.trigger]}{r.trigger === "always" ? "" : ` (${r.triggerValue})`}</td>
                  <td>{r.variants.length}</td>
                  <td><StatusBadge status={r.enabled ? "On" : "Off"} /></td>
                  <td className="space-x-3"><RuleSwitch id={r.id} enabled={r.enabled} /><RuleRemove id={r.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
      <Card>
        <CardHeader title="Add a rule" />
        <CardBody className="pt-0"><RuleForm audiences={Object.entries(AUDIENCES)} triggers={Object.entries(TRIGGERS)} /></CardBody>
      </Card>
    </div>
  );
}
