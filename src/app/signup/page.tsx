import { Suspense } from "react";
import { MagicLinkForm } from "@/components/magic-link-form";
import { AuthCover } from "@/components/auth-cover";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getLegalSettings } from "@/core/settings/platform-settings";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Create account · WaallooW" };

async function SignUpForm() {
  const { tenant } = await getRequestTenant();
  const legal = await getLegalSettings(getDb(), tenant.id);
  return <MagicLinkForm mode="signup" optinText={legal.consentText} />;
}

export default function SignUpPage() {
  return (
    <AuthCover>
      <PageHeader title="Create your account" description="Make a free sample of your branded video-call backdrop." />
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthCover>
  );
}
