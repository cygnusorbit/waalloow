import { AiPanel } from "@/components/admin-panels/ai-panel";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { AI_ACTION_LABELS, getAiSettings, monthSpend, usageByMonth, type AiAction } from "@/core/ai/usage";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { formatMoney, getLocale } from "@/core/settings/locale";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { PageHeader } from "@/components/ui/page-header";
import { TableCard } from "@/components/ui/table-card";

export default async function AiProvidersPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const [settings, spend, usage, general, locale] = await Promise.all([getAiSettings(db, tenant.id, key), monthSpend(db, tenant.id), usageByMonth(db, tenant.id), getGeneralSettings(db, tenant.id), getLocale(db, tenant.id)]);
  const currency = general.currency || "USD";
  const money = (n: number) => formatMoney(n, currency, locale);
  const budgetUsedUp = settings.monthlyBudget > 0 && spend >= settings.monthlyBudget;
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI providers and cost"
        description={`This month: ${money(spend)} spent${settings.monthlyBudget > 0 ? ` of ${money(settings.monthlyBudget)}` : " (no budget set)"}.${budgetUsedUp ? " The budget is used up, so new generations are paused until next month." : ""}`}
      />
      <AiPanel />
      <TableCard title="Usage by month">
        {usage.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No AI calls recorded yet.</p> : (
          <table className="w-full text-start text-sm">
            <thead><tr><th>Month</th><th>Module</th><th>What</th><th>Calls</th><th>Failed</th><th>Cost</th></tr></thead>
            <tbody>
              {usage.map((r) => (
                <tr key={`${r.month}|${r.module}|${r.action}`}>
                  <td>{r.month}</td><td>{r.module}</td><td>{AI_ACTION_LABELS[r.action as AiAction] ?? r.action}</td><td>{r.ok}</td><td>{r.failed}</td><td>{money(r.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}
