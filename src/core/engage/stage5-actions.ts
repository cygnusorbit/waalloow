"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { isMaster } from "../auth/master.ts";
import { requireCustomer, getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { createInboundSecret } from "../ghl/inbound.ts";
import { InsightsError, saveAlertSettings } from "../insights/insights.ts";
import { chooseWinner, createRule, NotificationError, recordEvent, removeRule, setRuleEnabled, type Audience, type Trigger } from "./notifications.ts";
import { FunnelError, MOMENT_KEYS, saveFunnel } from "./funnel.ts";

export type EngageState = { error?: string; saved?: boolean; secret?: string } | undefined;
const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** One Master-only change: known errors show on the form, every change goes in the audit log (never with secrets). */
const run = async (
  action: string,
  target: string,
  detail: Record<string, unknown>,
  paths: string[],
  work: (ctx: { db: ReturnType<typeof getDb>; tenantId: string; key: Buffer }) => Promise<Partial<NonNullable<EngageState>> | void>,
): Promise<EngageState> => {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  let extra: Partial<NonNullable<EngageState>> | void;
  try {
    extra = await work({ db, tenantId: tenant.id, key: parseSecretsKey(process.env.SECRETS_KEY) });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action, target, detail });
  } catch (e) {
    if (e instanceof NotificationError || e instanceof FunnelError || e instanceof InsightsError) return { error: e.message };
    throw e;
  }
  for (const p of paths) revalidatePath(p);
  revalidatePath("/app", "layout");
  return { saved: true, ...(extra ?? {}) };
};

const day = (raw: string, label: string, endOfDay: boolean): Date | null => {
  const t = raw.trim();
  if (!t) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(`${t}T00:00:00Z`))) throw new NotificationError(`${label} must be a date.`);
  const d = new Date(`${t}T00:00:00Z`);
  return endOfDay ? new Date(d.getTime() + 86_400_000 - 1) : d;
};

export async function createRuleAction(_p: EngageState, form: FormData): Promise<EngageState> {
  return run("notification.create", text(form, "name").slice(0, 80), {}, ["/admin/notifications", "/admin/ab-tests"], async ({ db, tenantId }) => {
    await createRule(db, tenantId, {
      name: text(form, "name"),
      audience: text(form, "audience") as Audience,
      trigger: text(form, "trigger") as Trigger,
      triggerValue: /^\d+$/.test(text(form, "triggerValue").trim() || "0") ? Number(text(form, "triggerValue").trim() || "0") : -1,
      frequencyHours: /^\d+$/.test(text(form, "frequencyHours").trim()) ? Number(text(form, "frequencyHours").trim()) : 0,
      startsAt: day(text(form, "startsAt"), "First day", false),
      endsAt: day(text(form, "endsAt"), "Last day", true),
      variants: [1, 2, 3, 4].map((n) => ({ text: text(form, `text${n}`), ctaLabel: text(form, `cta${n}`), href: text(form, `href${n}`) })),
    });
  });
}

export async function setRuleEnabledAction(id: string, enabled: boolean): Promise<EngageState> {
  return run(enabled ? "notification.on" : "notification.off", id, {}, ["/admin/notifications", "/admin/ab-tests"], ({ db, tenantId }) => setRuleEnabled(db, tenantId, id, enabled).then(() => undefined));
}

export async function removeRuleAction(id: string): Promise<EngageState> {
  return run("notification.remove", id, {}, ["/admin/notifications", "/admin/ab-tests"], ({ db, tenantId }) => removeRule(db, tenantId, id));
}

export async function chooseWinnerAction(id: string, variantKey: string): Promise<EngageState> {
  return run("notification.winner", id, { variant: variantKey }, ["/admin/notifications", "/admin/ab-tests"], ({ db, tenantId }) => chooseWinner(db, tenantId, id, variantKey));
}

export async function saveFunnelAction(_p: EngageState, form: FormData): Promise<EngageState> {
  return run("funnel.save", "funnel", {}, ["/admin/funnel-redirects"], ({ db, tenantId }) => saveFunnel(db, tenantId, Object.fromEntries(MOMENT_KEYS.map((m) => [m, text(form, m)])) as never).then(() => undefined));
}

export async function saveAlertsAction(_p: EngageState, form: FormData): Promise<EngageState> {
  return run("alerts.save", "alerts", {}, ["/admin/alerts", "/admin"], ({ db, tenantId }) =>
    saveAlertSettings(db, tenantId, { aiBudgetPercent: text(form, "aiBudgetPercent"), failedWebhooks: text(form, "failedWebhooks"), failedJobs: text(form, "failedJobs"), failedAiCalls: text(form, "failedAiCalls") }).then(() => undefined),
  );
}

export async function createInboundSecretAction(): Promise<EngageState> {
  return run("ghl.inbound.secret", "ghl", {}, ["/admin/ghl"], async ({ db, tenantId, key }) => ({ secret: await createInboundSecret(db, tenantId, key) }));
}

/** A customer closes a banner. It stays hidden for the rule's "show again after" time. */
export async function dismissNotificationAction(ruleId: string, variantKey: string): Promise<void> {
  const { session, tenant, db } = await requireCustomer();
  const preview = Boolean((session.session as { impersonatedBy?: string | null }).impersonatedBy) || (await isMaster(db, session.user.id));
  if (!preview) await recordEvent(db, tenant.id, ruleId, variantKey, "dismiss", session.user.id);
  revalidatePath("/app", "layout");
}
