import { TemplateEditor } from "@/components/email-admin-forms";
import { requireMaster } from "@/core/auth/require-master";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { GENERAL_TAGS } from "@/core/email/general-tags";
import { getTemplates, TEMPLATE_DEFS, TEMPLATE_KINDS } from "@/core/email/templates";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";

export default async function EmailTemplatesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireMaster();
  const { tab } = await searchParams;
  const current = TEMPLATE_KINDS.find((k) => k === tab) ?? TEMPLATE_KINDS[0]!;
  const { tenant } = await getRequestTenant();
  const templates = await getTemplates(getDb(), tenant.id, parseSecretsKey(process.env.SECRETS_KEY));
  return (
    <div className="space-y-4">
      <PageHeader title="Email templates" description={<>The wording of the emails your site sends. Every email needs its {"{{link}}"}. Use Preview to see it with sample values, and Reset to default to go back to the original wording.</>} />
      <Tabs label="Email templates" items={TEMPLATE_KINDS.map((k) => ({ label: TEMPLATE_DEFS[k].label, href: `/admin/email-templates?tab=${k}`, active: k === current }))} />
      {[current].map((kind) => (
        <TemplateEditor key={kind} kind={kind} label={TEMPLATE_DEFS[kind].label} when={TEMPLATE_DEFS[kind].when} placeholders={TEMPLATE_DEFS[kind].placeholders} general={GENERAL_TAGS.filter((g) => !(g.key in TEMPLATE_DEFS[kind].placeholders)).map(({ key, group, help }) => ({ key, group, help }))} subject={templates[kind].subject} text={templates[kind].text} custom={templates[kind].custom} />
      ))}
    </div>
  );
}
