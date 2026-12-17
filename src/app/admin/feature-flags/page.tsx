import { FlagsPanel } from "@/components/admin-panels/flags-panel";
import { PageHeader } from "@/components/ui/page-header";
import { requireMaster } from "@/core/auth/require-master";

export default async function FeatureFlagsPage() {
  await requireMaster();
  return (
    <div className="space-y-6">
      <PageHeader title="Feature flags and maintenance" description="Only the Master can change these, and every save is in the audit log." />
      <FlagsPanel />
    </div>
  );
}
