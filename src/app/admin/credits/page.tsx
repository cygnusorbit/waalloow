import { desc, eq } from "drizzle-orm";
import { CreditCostsPanel } from "@/components/admin-panels/credit-costs-panel";
import { CreatePackForm, ManualInstructionsForm, PackList, type PackRow } from "@/components/credit-packs-form";
import { GrantCreditsForm } from "@/components/grant-credits-form";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { creditLedger, user } from "@/core/db/schema";
import { formatDate, getLocale } from "@/core/settings/locale";
import { getMoney } from "@/core/settings/money-format";
import { staleNote } from "@/core/settings/stale-note";
import { currencySymbol, formatPrice, fromMinorUnits } from "@/core/plans/price";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { TableCard } from "@/components/ui/table-card";

const TABS = [
  { key: "costs", label: "Credit Costs" },
  { key: "packs", label: "Credit Packs" },
  { key: "give", label: "Give Credits" },
  { key: "transactions", label: "Credit Transactions" },
] as const;

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireMaster();
  const { tab: requested } = await searchParams;
  const tab = TABS.find((t) => t.key === requested)?.key ?? "costs";
  const { tenant } = await getRequestTenant();
  const locale = await getLocale(getDb(), tenant.id);
  const cs = await getCreditSettings(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  const money = await getMoney(getDb(), tenant.id);
  const packs: PackRow[] = cs.bundles.map((b) => ({
    id: b.id,
    name: b.name,
    credits: String(b.credits),
    price: fromMinorUnits(b.amount, cs.currency),
    symbol: currencySymbol(cs.currency, money.format),
    summary: `${b.credits} credits | ${formatPrice(b.amount, cs.currency, money.format)}`,
    currencyNote: staleNote(cs.currency, money.currency),
  }));
  const rows = tab !== "transactions" ? [] : await getDb()
    .select({ id: creditLedger.id, delta: creditLedger.delta, reason: creditLedger.reason, at: creditLedger.createdAt, email: user.email })
    .from(creditLedger)
    .innerJoin(user, eq(user.id, creditLedger.userId))
    .where(eq(creditLedger.tenantId, tenant.id))
    .orderBy(desc(creditLedger.createdAt))
    .limit(50);
  return (
    <div className="space-y-6">
      <PageHeader title="Credits" />
      <Tabs label="Credits sections" items={TABS.map((t) => ({ label: t.label, href: `/admin/credits?tab=${t.key}`, active: t.key === tab }))} />
      {tab === "costs" ? <CreditCostsPanel /> : null}
      {tab === "packs" ? (
        <>
          <CreatePackForm symbol={currencySymbol(money.currency, money.format)} currency={money.currency} />
          <PackList packs={packs} />
          <ManualInstructionsForm value={cs.manualInstructions} />
        </>
      ) : null}
      {tab === "give" ? (
        <Card>
          <CardHeader title="Give credits to a customer" />
          <CardBody className="pt-0"><GrantCreditsForm /></CardBody>
        </Card>
      ) : null}
      {tab === "transactions" ? (
      <TableCard title="Credit Transactions">
        {rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">No credit movements yet.</p> : (
          <table className="w-full text-start text-sm">
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}><td>{r.email}</td><td>{r.delta > 0 ? `+${r.delta}` : r.delta}</td><td>{r.reason}</td><td>{formatDate(r.at, locale)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
      ) : null}
    </div>
  );
}
