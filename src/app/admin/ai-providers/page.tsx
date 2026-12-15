import { AiSettingsForm } from "@/components/ai-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { listImageProviders } from "@/core/ai/image-provider";
import { AI_ACTION_LABELS, getAiSettings, minorToInput, monthSpend, usageByMonth, type AiAction } from "@/core/ai/usage";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { buildDeps } from "@/modules/backscreen/deps";
import { formatMoney, getLocale } from "@/core/settings/locale";
import { getGeneralSettings } from "@/core/settings/platform-settings";

export default async function AiProvidersPage() {
  await requireMaster();
  const { tenant, origin } = await getRequestTenant();
  const db = getDb();
  buildDeps(origin); // makes sure the server's providers are registered
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const [settings, spend, usage, general, locale] = await Promise.all([getAiSettings(db, tenant.id, key), monthSpend(db, tenant.id), usageByMonth(db, tenant.id), getGeneralSettings(db, tenant.id), getLocale(db, tenant.id)]);
  const currency = general.currency || "USD";
  const money = (n: number) => formatMoney(n, currency, locale);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">AI providers and cost</h1>
      <p className="max-w-xl text-sm text-neutral-600">
        This month: {money(spend)} spent{settings.monthlyBudget > 0 ? ` of ${money(settings.monthlyBudget)}` : " (no budget set)"}.
        {settings.monthlyBudget > 0 && spend >= settings.monthlyBudget ? " The budget is used up, so new generations are paused until next month." : ""}
      </p>
      <AiSettingsForm
        values={{ provider: settings.provider, image: minorToInput(settings.costs.image, currency), loop: minorToInput(settings.costs.loop, currency), assistant: minorToInput(settings.costs.assistant, currency), monthlyBudget: minorToInput(settings.monthlyBudget, currency) }}
        providers={listImageProviders()}
        serverProvider={process.env.AI_IMAGE_PROVIDER ?? "mock"}
        currency={currency}
      />
      <h2 className="font-medium">Usage by month</h2>
      {usage.length === 0 ? <p className="text-sm text-neutral-600">No AI calls recorded yet.</p> : (
        <table className="w-full max-w-3xl text-left text-sm">
          <thead><tr className="border-b border-neutral-200 text-neutral-500">
            <th className="py-2 pr-4 font-medium">Month</th><th className="py-2 pr-4 font-medium">Module</th><th className="py-2 pr-4 font-medium">What</th><th className="py-2 pr-4 font-medium">Calls</th><th className="py-2 pr-4 font-medium">Failed</th><th className="py-2 font-medium">Cost</th>
          </tr></thead>
          <tbody>
            {usage.map((r) => (
              <tr key={`${r.month}|${r.module}|${r.action}`} className="border-b border-neutral-100">
                <td className="py-2 pr-4">{r.month}</td><td className="py-2 pr-4">{r.module}</td>
                <td className="py-2 pr-4">{AI_ACTION_LABELS[r.action as AiAction] ?? r.action}</td><td className="py-2 pr-4">{r.ok}</td><td className="py-2 pr-4">{r.failed}</td><td className="py-2">{money(r.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
