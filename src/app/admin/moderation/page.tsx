import { ModerationPanel } from "@/components/admin-panels/moderation-panel";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { formatDate, getLocale } from "@/core/settings/locale";
import { listRefusals } from "@/core/moderation/moderation";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";

const REASONS: Record<string, string> = { "blocked-word": "Blocked word", "image-service": "Image service" };

export default async function ModerationPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [refused, locale] = await Promise.all([listRefusals(db, tenant.id), getLocale(db, tenant.id)]);
  const summary = `Last 30 days: ${refused.total} refused (${Object.entries(refused.byReason).map(([k, n]) => `${REASONS[k] ?? k} ${n}`).join(", ") || "none"}). The words a customer typed are not stored.`;
  return (
    <div className="space-y-6">
      <PageHeader title="Moderation" description="Words customers type in CreativeStudio (pictures, posters, logos) are checked against this list before anything is made. A match is refused and costs nothing. The image services also refuse some requests on their own. The list catches names, not look-alike pictures." />
      <ModerationPanel />
      {refused.latest.length === 0 ? (
        <Card aria-label="Refused requests"><CardHeader title="Refused requests" subtitle={summary} /></Card>
      ) : (
        <TableCard title="Refused requests" subtitle={summary}>
          <table className="w-full text-start text-sm">
            <thead><tr><th>When</th><th>Tool</th><th>Reason</th><th>List entry</th></tr></thead>
            <tbody>
              {refused.latest.map((r) => (
                <tr key={r.id}><td>{formatDate(r.when, locale)}</td><td>{r.tool}</td><td>{REASONS[r.reason] ?? r.reason}</td><td>{r.entry}</td></tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
    </div>
  );
}
