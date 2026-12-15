import { Suspense } from "react";
import { MagicLinkForm } from "@/components/magic-link-form";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getLegalSettings } from "@/core/settings/platform-settings";

export const metadata = { title: "Create account · WaallooW" };

async function SignUpForm() {
  const { tenant } = await getRequestTenant();
  const legal = await getLegalSettings(getDb(), tenant.id);
  return <MagicLinkForm mode="signup" optinText={legal.consentText} />;
}

export default function SignUpPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="text-sm text-neutral-600">Make a free sample of your branded video-call backdrop.</p>
      <Suspense>
        <SignUpForm />
      </Suspense>
    </main>
  );
}
