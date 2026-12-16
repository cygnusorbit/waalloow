import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractForm, StatusForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getDb } from "@/core/db/client";
import { getTenantDetail } from "@/core/tenants/tenants";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";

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
    <div className="space-y-6">
      <PageHeader title={<>{d.tenant.name}</>} description={<><Link href="/admin/tenants" className="underline">Tenants</Link> · {d.tenant.type === "white_label" ? "White Label" : "Enterprise"}</>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <Card>
        <CardBody className="space-y-5">
          <div className="flex flex-col items-center gap-3 text-center">
            <Avatar name={d.tenant.name} size="lg" />
            <p className="text-lg font-medium text-ink">{d.tenant.name}</p>
            <div className="flex flex-wrap justify-center gap-2"><Badge tone="primary">{d.tenant.type === "white_label" ? "White Label" : "Enterprise"}</Badge><StatusBadge status={d.tenant.status} /></div>
          </div>
          <dl className="space-y-3 border-t border-line pt-4 text-[0.9375rem]">
            <div><dt className="text-muted">Domains</dt><dd className="text-ink">{d.domains.length ? d.domains.map((x) => `${x.host}${x.verifiedAt ? "" : " (not verified)"}`).join(", ") : "None yet"}</dd></div>
            {pending ? <div><dt className="text-muted">First admin</dt><dd className="break-all text-ink">{pending}</dd></div> : null}
            <div><dt className="text-muted">Renews</dt><dd className="text-ink">{day(d.contract?.renewsAt) || "Not set"}</dd></div>
          </dl>
        </CardBody>
      </Card>
      <div className="space-y-6">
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
      </div>
    </div>
  );
}
