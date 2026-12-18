import { EnableTwoFactor } from "@/components/enable-two-factor";
import { requireAdminUser } from "@/core/auth/require-staff";
import { StaffTwoFactorForm } from "@/components/ops-forms";
import { getOps } from "@/core/ops/ops";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getPlatformTenantId } from "@/core/tenancy/platform";
import { PageHeader } from "@/components/ui/page-header";

export default async function SecurityPage() {
  const { session, master } = await requireAdminUser();
  const tenantId = master ? await getPlatformTenantId(getDb()) : null;
  const ops = tenantId ? await getOps(getDb(), tenantId, parseSecretsKey(process.env.SECRETS_KEY)) : null;
  return (
    <div className="space-y-6">
      <PageHeader title="Security" />
      <p className="max-w-xl text-sm text-neutral-600">
        {master ? "The Master account can do everything, so it should use two-factor sign-in." : "Two-factor sign-in asks for a code from your authenticator app each time you sign in."}
      </p>
      <EnableTwoFactor enabled={!!session.user.twoFactorEnabled} />
      {ops ? <StaffTwoFactorForm required={ops.staffTwoFactor} /> : null}
    </div>
  );
}
