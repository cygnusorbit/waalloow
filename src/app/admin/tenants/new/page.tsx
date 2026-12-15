import { CreateTenantForm } from "@/components/ops-forms";
import { requireMaster } from "@/core/auth/require-master";
import { CREATABLE_TYPES } from "@/core/tenants/tenants";

export default async function CreateTenantPage() {
  await requireMaster();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Create tenant</h1>
        <p className="mt-1 max-w-xl text-sm text-neutral-600">Add a White Label or Enterprise customer, with its settings and contract record. The tenant starts active, with no modules until you switch them on in the Module registry.</p>
      </div>
      <CreateTenantForm types={Object.entries(CREATABLE_TYPES)} />
    </div>
  );
}
