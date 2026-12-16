import { EnableTwoFactor } from "@/components/enable-two-factor";
import { requireMaster } from "@/core/auth/require-master";
import { PageHeader } from "@/components/ui/page-header";

export default async function SecurityPage() {
  const session = await requireMaster();
  return (
    <div className="space-y-6">
      <PageHeader title="Security" />
      <p className="max-w-xl text-sm text-neutral-600">
        The Master account can do everything, so it should use two-factor sign-in.
      </p>
      <EnableTwoFactor enabled={!!session.user.twoFactorEnabled} />
    </div>
  );
}
