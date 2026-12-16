import { CreateTenantForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { CREATABLE_TYPES } from "@/core/tenants/tenants";
import { PageHeader } from "@/components/ui/page-header";

export default async function CreateTenantPage() {
  await requireMaster();
  return (
    <div className="space-y-6">
      <PageHeader title="Create tenant" description="Add a White Label or Enterprise customer, with its settings and contract record. The tenant starts active, with no modules until you switch them on in the Module registry." />
      <CreateTenantForm types={Object.entries(CREATABLE_TYPES)} />
    </div>
  );
}
