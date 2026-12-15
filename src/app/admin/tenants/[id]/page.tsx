import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractForm, StatusForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { getTenantDetail } from "@/core/tenants/tenants";

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
const UUID = /^[0-9a-f-]{36}$/i;

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireMaster();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const d = await getTenantDetail(getDb(), id);
  if (!d || d.tenant.type === "platform") notFound();
  const pending = (d.settings?.extra as { firstAdminEmail?: string } | null)?.firstAdminEmail;
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm"><Link href="/admin/tenants" className="underline">Tenants</Link></p>
        <h1 className="text-2xl font-semibold">{d.tenant.name}</h1>
        <p className="mt-1 text-sm text-neutral-600">{d.tenant.type === "white_label" ? "White Label" : "Enterprise"} · {d.tenant.status}{d.domains.length ? ` · ${d.domains.map((x) => `${x.host}${x.verifiedAt ? "" : " (not verified)"}`).join(", ")}` : ""}</p>
        {pending ? <p className="mt-1 text-sm text-neutral-600">First admin: {pending}</p> : null}
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Contract</h2>
        <ContractForm tenantId={id} startsAt={day(d.contract?.startsAt)} termMonths={d.contract?.termMonths ? String(d.contract.termMonths) : ""} renewsAt={day(d.contract?.renewsAt)} notes={d.contract?.notes ?? ""} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">State</h2>
        <p className="max-w-xl text-sm text-neutral-600">A suspended tenant&apos;s customers cannot use it. Reactivate it to turn it back on.</p>
        <StatusForm tenantId={id} status={d.tenant.status} />
      </section>
    </div>
  );
}
