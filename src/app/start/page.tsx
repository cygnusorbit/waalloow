import { Suspense } from "react";
import { StartWizard } from "@/components/start-wizard";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getLegalSettings } from "@/core/settings/platform-settings";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "Make your backdrop · WaallooW" };

async function Wizard() {
  const { tenant } = await getRequestTenant();
  const legal = await getLegalSettings(getDb(), tenant.id);
  return (
    <Suspense>
      <StartWizard optinText={legal.consentText} privacyUrl={legal.privacyUrl || "/privacy"} termsUrl={legal.termsUrl || "/terms"} />
    </Suspense>
  );
}

export default function StartPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-6">
      <PageHeader title="Make your free sample" />
      <Suspense>
        <Wizard />
      </Suspense>
    </main>
  );
}
