import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { emailOptins } from "../db/schema.ts";
import { createOpportunity, removeTags, upsertContact } from "./client.ts";
import { resolveGhl } from "./config.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type GhlEvent =
  | { kind: "signup" }
  | { kind: "purchase"; amountMinor: number; currency: string; label: string }
  | { kind: "plan"; planKey: string; otherPlanKeys: string[] }
  | { kind: "credits"; balance: number };

export type GhlPushResult = "done" | "disabled" | "skipped" | "failed";

const planTag = (key: string) => `plan-${key}`;

/**
 * Pushes one thing that happened to a customer into GoHighLevel: tags, custom fields and, where a pipeline is set,
 * an opportunity. Only people with a confirmed, still-active marketing opt-in are sent. Never throws, so a
 * GoHighLevel outage can never block a sign-up, payment or plan change.
 */
export const pushGhlEvent = async (
  db: Db,
  args: { tenantId: string; moduleKey: string; email: string; name: string; key: Buffer; event: GhlEvent; plan?: string; credits?: number; fetchImpl?: typeof fetch },
): Promise<GhlPushResult> => {
  try {
    const cfg = await resolveGhl(db, args.tenantId, args.moduleKey, args.key);
    if (!cfg.enabled || !cfg.token || !cfg.locationId) return "disabled";
    const [ok] = await db
      .select({ id: emailOptins.id })
      .from(emailOptins)
      .where(and(eq(emailOptins.tenantId, args.tenantId), eq(emailOptins.email, args.email.toLowerCase()), isNotNull(emailOptins.confirmedAt), isNull(emailOptins.optedOutAt)))
      .limit(1);
    if (!ok) return "skipped";

    const ev = args.event;
    const tags = [...cfg.tags];
    const customFields: { key: string; value: string }[] = [];
    if (ev.kind === "signup") tags.push("waalloow-signup");
    if (ev.kind === "purchase") tags.push("waalloow-customer");
    if (ev.kind === "plan") tags.push(planTag(ev.planKey));
    if (args.plan && cfg.fieldPlan) customFields.push({ key: cfg.fieldPlan, value: args.plan });
    if (ev.kind === "plan" && cfg.fieldPlan) customFields.push({ key: cfg.fieldPlan, value: ev.planKey });
    const credits = ev.kind === "credits" ? ev.balance : args.credits;
    if (credits !== undefined && cfg.fieldCredits) customFields.push({ key: cfg.fieldCredits, value: String(credits) });

    const f = args.fetchImpl;
    const contact = await upsertContact(cfg, { email: args.email, name: args.name, tags: [...new Set(tags)], source: "WaallooW", customFields: dedupeFields(customFields) }, f);
    if (ev.kind === "plan") await removeTags(cfg, contact.id, ev.otherPlanKeys.filter((k) => k !== ev.planKey).map(planTag), f);
    if (cfg.pipelineId && ev.kind === "signup" && cfg.signupStageId) await createOpportunity(cfg, { pipelineId: cfg.pipelineId, stageId: cfg.signupStageId, contactId: contact.id, name: `${args.name} sign-up` }, f);
    if (cfg.pipelineId && ev.kind === "purchase" && cfg.purchaseStageId) {
      await createOpportunity(cfg, { pipelineId: cfg.pipelineId, stageId: cfg.purchaseStageId, contactId: contact.id, name: `${args.name}: ${ev.label}`, value: ev.amountMinor / 100 }, f);
    }
    return "done";
  } catch (e) {
    console.error("GHL event failed", e instanceof Error ? e.message : e);
    return "failed";
  }
};

const dedupeFields = (fields: { key: string; value: string }[]) => [...new Map(fields.map((f) => [f.key, f])).values()];
