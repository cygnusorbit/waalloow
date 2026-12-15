import { TemplateEditor } from "@/components/email-admin-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { getTemplates, TEMPLATE_DEFS, TEMPLATE_KINDS } from "@/core/email/templates";

export default async function EmailTemplatesPage() {
  await requireMaster();
  const { tenant } = await getRequestTenant();
  const templates = await getTemplates(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Email templates</h1>
      <p className="max-w-xl text-sm text-neutral-600">The wording of the emails your site sends. Every email needs its {"{{link}}"}. Use Preview to see it with sample values, and Reset to default to go back to the original wording.</p>
      {TEMPLATE_KINDS.map((kind) => (
        <TemplateEditor key={kind} kind={kind} label={TEMPLATE_DEFS[kind].label} when={TEMPLATE_DEFS[kind].when} placeholders={TEMPLATE_DEFS[kind].placeholders} subject={templates[kind].subject} text={templates[kind].text} custom={templates[kind].custom} />
      ))}
    </div>
  );
}
