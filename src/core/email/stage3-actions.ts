"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { checkDomain, DomainCheckError, type DomainCheck } from "./dns-check.ts";
import { addSuppression, removeSuppression, SuppressionError } from "./suppression.ts";
import { isTemplateKind, renderTemplate, resetTemplate, saveTemplate, TEMPLATE_DEFS, TemplateError, validateTemplate } from "./templates.ts";

export type EmailAdminState = { error?: string; saved?: boolean; preview?: { subject: string; text: string } } | undefined;
export type DomainCheckState = { error?: string; result?: DomainCheck } | undefined;

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** Runs one Master-only change: known errors show on the form, every change goes in the audit log. */
const run = async (action: string, target: string, detail: Record<string, unknown>, work: (ctx: { db: ReturnType<typeof getDb>; tenantId: string; key: Buffer }) => Promise<void>): Promise<EmailAdminState> => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await work({ db, tenantId: tenant.id, key: parseSecretsKey(process.env.SECRETS_KEY) });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action, target, detail });
  } catch (e) {
    if (e instanceof TemplateError || e instanceof SuppressionError) return { error: e.message };
    throw e;
  }
  return { saved: true };
};

export async function saveTemplateAction(_p: EmailAdminState, form: FormData): Promise<EmailAdminState> {
  const kind = text(form, "kind");
  if (!isTemplateKind(kind)) return { error: "Unknown email." };
  const r = await run("email.template.save", kind, { kind }, ({ db, tenantId, key }) => saveTemplate(db, tenantId, kind, { subject: text(form, "subject"), text: text(form, "text") }, key));
  revalidatePath("/admin/email-templates");
  return r;
}

export async function resetTemplateAction(_p: EmailAdminState, form: FormData): Promise<EmailAdminState> {
  const kind = text(form, "kind");
  if (!isTemplateKind(kind)) return { error: "Unknown email." };
  const r = await run("email.template.reset", kind, { kind }, ({ db, tenantId, key }) => resetTemplate(db, tenantId, kind, key));
  revalidatePath("/admin/email-templates");
  return r;
}

/** Shows what the email would look like with sample values. Nothing is saved or sent. */
export async function previewTemplateAction(_p: EmailAdminState, form: FormData): Promise<EmailAdminState> {
  await requireMaster();
  const kind = text(form, "kind");
  if (!isTemplateKind(kind)) return { error: "Unknown email." };
  try {
    const t = validateTemplate(kind, { subject: text(form, "subject"), text: text(form, "text") });
    const m = renderTemplate(t, TEMPLATE_DEFS[kind].sample, "customer@example.com");
    return { preview: { subject: m.subject, text: m.text } };
  } catch (e) {
    if (e instanceof TemplateError) return { error: e.message };
    throw e;
  }
}

export async function addSuppressionAction(_p: EmailAdminState, form: FormData): Promise<EmailAdminState> {
  const email = text(form, "email");
  let added = true;
  const r = await run("email.suppression.add", "email_suppressions", { reason: "manual" }, async ({ db, tenantId }) => {
    added = await addSuppression(db, tenantId, { email, reason: "manual", note: text(form, "note") });
  });
  revalidatePath("/admin/consent-log");
  return r?.saved && !added ? { error: "That address is already on the list." } : r;
}

export async function removeSuppressionAction(_p: EmailAdminState, form: FormData): Promise<EmailAdminState> {
  const id = text(form, "id");
  const r = await run("email.suppression.remove", id, { id }, ({ db, tenantId }) => removeSuppression(db, tenantId, id));
  revalidatePath("/admin/consent-log");
  return r;
}

/** Looks up SPF, DKIM and DMARC for the domain typed. Read only: nothing is saved. */
export async function checkDomainAction(_p: DomainCheckState, form: FormData): Promise<DomainCheckState> {
  await requireMaster();
  try {
    return { result: await checkDomain(text(form, "domain"), text(form, "selector")) };
  } catch (e) {
    if (e instanceof DomainCheckError) return { error: e.message };
    throw e;
  }
}
