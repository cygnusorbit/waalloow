import { FunnelForm } from "@/components/engage-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getFunnel, MOMENT_KEYS, MOMENTS } from "@/core/engage/funnel";
import { PageHeader } from "@/components/ui/page-header";

export default async function FunnelRedirectsPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const f = await getFunnel(getDb(), tenant.id);
  return (
    <div className="space-y-4">
      <PageHeader title="Funnel redirects" description={<>Where a person goes next at four moments. Empty keeps the normal page. A funnel redirect after opt-in wins over the GoHighLevel funnel link. After a paid purchase the person lands on your page instead of the thank-you note. These are different from &ldquo;SEO and redirects&rdquo;, which only moves old addresses.</>} />
      <FunnelForm rows={MOMENT_KEYS.map((k) => ({ key: k, label: MOMENTS[k], value: f[k] }))} />
    </div>
  );
}
