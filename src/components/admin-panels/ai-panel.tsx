import { AiKeysForm, AiSettingsForm } from "@/components/ai-forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getRequestTenant } from "@/core/auth/request-context";
import { getAiSettings, minorToInput } from "@/core/ai/usage";
import { AI_VENDORS, AI_VENDOR_LABELS, availableImageProviders, getVendorKeys, maskKey } from "@/core/ai/vendor-keys";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { buildDeps } from "@/modules/backscreen/deps";

/** Provider, cost, monthly budget and vendor keys. Shown on AI providers and cost and on Module settings. */
export async function AiPanel() {
  const { tenant, origin } = await getRequestTenant();
  const db = getDb();
  buildDeps(origin); // makes sure the server's providers are registered
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const [settings, general, providers, saved] = await Promise.all([getAiSettings(db, tenant.id, key), getGeneralSettings(db, tenant.id), availableImageProviders(db, tenant.id, key), getVendorKeys(db, tenant.id, key)]);
  const currency = general.currency || "USD";
  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <AiSettingsForm
            values={{ provider: settings.provider, image: minorToInput(settings.costs.image, currency), loop: minorToInput(settings.costs.loop, currency), assistant: minorToInput(settings.costs.assistant, currency), monthlyBudget: minorToInput(settings.monthlyBudget, currency) }}
            providers={providers}
            serverProvider={process.env.AI_IMAGE_PROVIDER ?? "mock"}
            currency={currency}
          />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Vendor keys" subtitle="Keys for the AI vendors, stored encrypted. A key saved here is used instead of the server's own key for that vendor." />
        <CardBody className="pt-0">
          <AiKeysForm rows={AI_VENDORS.map((v) => ({ vendor: v, label: AI_VENDOR_LABELS[v], masked: saved[v] ? maskKey(saved[v]) : null }))} />
        </CardBody>
      </Card>
    </div>
  );
}
