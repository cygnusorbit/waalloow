"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { ApiKeyError, createApiKey, revokeApiKey, SCOPE_KEYS } from "../apikeys/apikeys.ts";
import { cancelJob, retryJob, runJobs } from "../jobs/jobs.ts";
import { getStorage } from "../storage/local.ts";
import { setTenantStatus, createTenant, getTenantDetail, saveContract, TenantError, validateTenant } from "../tenants/tenants.ts";
import { issueTenantInvoice, markTenantInvoicePaid, voidTenantInvoice } from "../tenants/tenant-invoices.ts";
import { setModuleSwitch } from "../tenants/modules.ts";
import { addEndpoint, removeEndpoint, setEndpointActive, WebhookError } from "../webhooks/webhooks.ts";
import { FLAG_KEYS, OpsError, saveFlags, saveMaintenance, saveOperations, saveStaffTwoFactor, validateOperations } from "./ops.ts";
import { modules } from "../../registry.ts";

export type OpsState = { error?: string; saved?: boolean; secret?: string } | undefined;
const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const on = (form: FormData, name: string) => form.get(name) === "on";

/** One Master-only change: known errors show on the form, every change goes in the audit log (never with secrets). */
const run = async (
  action: string,
  target: string,
  detail: Record<string, unknown>,
  paths: string[],
  work: (ctx: { db: ReturnType<typeof getDb>; tenantId: string; key: Buffer }) => Promise<Partial<NonNullable<OpsState>> | void>,
): Promise<OpsState> => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  let extra: Partial<NonNullable<OpsState>> | void;
  try {
    extra = await work({ db, tenantId: tenant.id, key: parseSecretsKey(process.env.SECRETS_KEY) });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action, target, detail });
  } catch (e) {
    if (e instanceof OpsError || e instanceof WebhookError || e instanceof ApiKeyError || e instanceof TenantError) return { error: e.message };
    throw e;
  }
  for (const p of paths) revalidatePath(p);
  return { saved: true, ...(extra ?? {}) };
};

export async function saveFlagsAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const flags = Object.fromEntries(FLAG_KEYS.map((k) => [k, on(form, k)]));
  return run("ops.flags.save", "feature-flags", { flags }, ["/admin/feature-flags"], ({ db, tenantId, key }) => saveFlags(db, tenantId, flags, key));
}

export async function saveMaintenanceAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const state = on(form, "on");
  return run("ops.maintenance.save", "maintenance", { on: state }, ["/admin/feature-flags", "/app", "/"], ({ db, tenantId, key }) => saveMaintenance(db, tenantId, { on: state, message: text(form, "message") }, key));
}

export async function saveStaffTwoFactorAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const required = on(form, "required");
  return run("ops.staff_two_factor.save", "staff", { required }, ["/admin/security"], ({ db, tenantId, key }) => saveStaffTwoFactor(db, tenantId, required, key));
}

export async function saveOperationsAction(_p: OpsState, form: FormData): Promise<OpsState> {
  let v: ReturnType<typeof validateOperations>;
  try {
    v = validateOperations({ retentionDays: text(form, "retentionDays"), freeTries: text(form, "freeTries") });
  } catch (e) {
    if (e instanceof OpsError) return { error: e.message };
    throw e;
  }
  return run("ops.settings.save", "platform-settings", { ...v }, ["/admin/platform-settings", "/pricing"], ({ db, tenantId, key }) => saveOperations(db, tenantId, v, key));
}

export async function saveModulesAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const targetId = text(form, "tenantId");
  const changes = modules.map((m) => ({ key: m.key, enabled: on(form, m.key) }));
  return run("tenant.modules.save", targetId, { modules: changes }, ["/admin/modules"], async ({ db }) => {
    if (!(await getTenantDetail(db, targetId))) throw new TenantError("Tenant not found.");
    for (const c of changes) await setModuleSwitch(db, targetId, c.key, c.enabled);
  });
}

export async function addWebhookAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const events = form.getAll("events").map(String);
  return run("webhook.add", "webhook_endpoints", { events }, ["/admin/webhooks"], async ({ db, tenantId, key }) => {
    const r = await addEndpoint(db, tenantId, { url: text(form, "url"), events }, key);
    return { secret: r.secret };
  });
}

export async function setWebhookActiveAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "id");
  const active = text(form, "active") === "1";
  return run("webhook.toggle", id, { active }, ["/admin/webhooks"], ({ db, tenantId }) => setEndpointActive(db, tenantId, id, active));
}

export async function removeWebhookAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "id");
  return run("webhook.remove", id, {}, ["/admin/webhooks"], ({ db, tenantId }) => removeEndpoint(db, tenantId, id));
}

export async function createApiKeyAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const scopes = form.getAll("scopes").map(String).filter((s) => (SCOPE_KEYS as string[]).includes(s));
  return run("apikey.create", "api_keys", { scopes }, ["/admin/api-keys"], async ({ db, tenantId }) => {
    const r = await createApiKey(db, tenantId, { name: text(form, "name"), scopes });
    return { secret: r.key };
  });
}

export async function revokeApiKeyAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "id");
  return run("apikey.revoke", id, {}, ["/admin/api-keys"], ({ db, tenantId }) => revokeApiKey(db, tenantId, id));
}

export async function runJobsNowAction(): Promise<OpsState> {
  return run("jobs.run_now", "jobs", {}, ["/admin/jobs", "/admin/webhooks"], async ({ db, key }) => {
    await runJobs(db, key, { storage: getStorage() });
  });
}

export async function retryJobAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "id");
  return run("jobs.retry", id, {}, ["/admin/jobs"], async ({ db, tenantId }) => {
    if (!(await retryJob(db, tenantId, id))) throw new OpsError("Only a failed or cancelled job can be retried.");
  });
}

export async function cancelJobAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "id");
  return run("jobs.cancel", id, {}, ["/admin/jobs"], async ({ db, tenantId }) => {
    if (!(await cancelJob(db, tenantId, id))) throw new OpsError("Only a waiting job can be cancelled.");
  });
}

const TENANT_FIELDS = ["name", "type", "contactEmail", "country", "currency", "timezone", "language", "domain", "startsAt", "termMonths", "notes", "firstAdminEmail"] as const;

export async function createTenantAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  let id: string;
  try {
    const v = validateTenant(Object.fromEntries(TENANT_FIELDS.map((k) => [k, text(form, k)])) as Record<(typeof TENANT_FIELDS)[number], string>);
    const r = await createTenant(db, v);
    id = r.id;
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "tenant.create", target: id, detail: { name: v.name, type: v.type, domain: v.domain, adminAttached: r.adminAttached } });
  } catch (e) {
    if (e instanceof TenantError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/tenants");
  redirect(`/admin/tenants/${id}`);
}

export async function saveContractAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "tenantId");
  return run("tenant.contract.save", id, {}, [`/admin/tenants/${id}`, "/admin/tenants"], ({ db }) =>
    saveContract(db, id, { startsAt: text(form, "startsAt"), termMonths: text(form, "termMonths"), renewsAt: text(form, "renewsAt"), notes: text(form, "notes"), limits: text(form, "limits") }),
  );
}

export async function issueTenantInvoiceAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "tenantId");
  return run("tenant.invoice.issue", id, {}, [`/admin/tenants/${id}`], async ({ db }) => {
    await issueTenantInvoice(db, id, { description: text(form, "description"), amount: text(form, "amount"), currency: text(form, "currency"), dueAt: text(form, "dueAt") });
  });
}

export async function markTenantInvoicePaidAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "tenantId");
  const invoiceId = text(form, "invoiceId");
  return run("tenant.invoice.paid", invoiceId, { tenantId: id }, [`/admin/tenants/${id}`], ({ db }) => markTenantInvoicePaid(db, id, invoiceId, text(form, "note")));
}

export async function voidTenantInvoiceAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "tenantId");
  const invoiceId = text(form, "invoiceId");
  return run("tenant.invoice.void", invoiceId, { tenantId: id }, [`/admin/tenants/${id}`], ({ db }) => voidTenantInvoice(db, id, invoiceId));
}

export async function setTenantStatusAction(_p: OpsState, form: FormData): Promise<OpsState> {
  const id = text(form, "tenantId");
  const status = text(form, "status");
  if (status !== "active" && status !== "suspended") return { error: "Choose Suspend or Reactivate." };
  return run(`tenant.${status}`, id, { status }, [`/admin/tenants/${id}`, "/admin/tenants"], ({ db }) => setTenantStatus(db, id, status));
}
