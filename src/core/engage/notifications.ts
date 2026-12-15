import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { notificationEvents, notificationRules } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { safeHref } from "../pages/safe.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class NotificationError extends Error {}

export const MAX_RULES = 50;
export const MAX_VARIANTS = 4;
export const MAX_TEXT = 200;
const KEYS = ["a", "b", "c", "d"] as const;

export const AUDIENCES = { all: "Everyone", free: "People without a paid plan", paid: "People on a paid plan" } as const;
export const TRIGGERS = { always: "Always", credits_low: "Credits are low", new_signup: "New account" } as const;
export type Audience = keyof typeof AUDIENCES;
export type Trigger = keyof typeof TRIGGERS;
export type Variant = { key: string; text: string; ctaLabel: string; href: string };
export type RuleInput = {
  name: string;
  audience: Audience;
  trigger: Trigger;
  triggerValue: number;
  variants: { text: string; ctaLabel: string; href: string }[];
  frequencyHours: number;
  startsAt: Date | null;
  endsAt: Date | null;
};

/** Checks one rule form. Throws a message the form can show. */
export const validateRule = (raw: RuleInput): Omit<RuleInput, "variants"> & { variants: Variant[] } => {
  const name = raw.name.replace(/\s+/g, " ").trim();
  if (!name || name.length > 80) throw new NotificationError("Give the rule a name of up to 80 characters.");
  if (!(raw.audience in AUDIENCES)) throw new NotificationError("Choose who sees it.");
  if (!(raw.trigger in TRIGGERS)) throw new NotificationError("Choose when it shows.");
  if (!Number.isInteger(raw.triggerValue) || raw.triggerValue < 0 || raw.triggerValue > 100000) throw new NotificationError("The number for the trigger must be a whole number from 0 up.");
  if (raw.trigger !== "always" && raw.triggerValue < 1) throw new NotificationError("This trigger needs a number of 1 or more.");
  if (!Number.isInteger(raw.frequencyHours) || raw.frequencyHours < 1 || raw.frequencyHours > 24 * 90) throw new NotificationError("Show again after must be 1 to 2160 hours.");
  if (raw.startsAt && raw.endsAt && raw.endsAt.getTime() <= raw.startsAt.getTime()) throw new NotificationError("The last day must be after the first day.");
  const filled = raw.variants.filter((v) => v.text.trim());
  if (filled.length < 1) throw new NotificationError("Write the message.");
  if (filled.length > MAX_VARIANTS) throw new NotificationError(`At most ${MAX_VARIANTS} messages.`);
  const variants = filled.map((v, i): Variant => {
    const text = v.text.replace(/\s+/g, " ").trim();
    const ctaLabel = v.ctaLabel.trim();
    const href = v.href.trim() ? safeHref(v.href.trim()) : "";
    if (text.length > MAX_TEXT) throw new NotificationError(`A message can be up to ${MAX_TEXT} characters.`);
    if (ctaLabel.length > 40) throw new NotificationError("A button label can be up to 40 characters.");
    if (v.href.trim() && href === "#") throw new NotificationError("The link must be a web address (https://…) or a path like /app/plan.");
    if (Boolean(ctaLabel) !== Boolean(href)) throw new NotificationError("Give the button both a label and a link, or neither.");
    return { key: KEYS[i] as string, text, ctaLabel, href };
  });
  return { ...raw, name, variants };
};

const parseVariants = (json: string): Variant[] => {
  try {
    const v = JSON.parse(json) as Variant[];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export type Rule = Omit<typeof notificationRules.$inferSelect, "variants"> & { variants: Variant[] };
const toRule = (r: typeof notificationRules.$inferSelect): Rule => ({ ...r, variants: parseVariants(r.variants) });

export const listRules = async (db: Db, tenantId: string): Promise<Rule[]> =>
  (await scoped(db, { tenantId }).select(notificationRules)).map(toRule).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

export const createRule = async (db: Db, tenantId: string, raw: RuleInput): Promise<string> => {
  const r = validateRule(raw);
  if ((await listRules(db, tenantId)).length >= MAX_RULES) throw new NotificationError(`At most ${MAX_RULES} rules.`);
  const id = randomUUID();
  await scoped(db, { tenantId }).insert(notificationRules, {
    id, name: r.name, audience: r.audience, trigger: r.trigger, triggerValue: r.triggerValue, variants: JSON.stringify(r.variants),
    frequencyHours: r.frequencyHours, startsAt: r.startsAt, endsAt: r.endsAt, enabled: false,
  });
  return id;
};

export const setRuleEnabled = (db: Db, tenantId: string, id: string, enabled: boolean) => scoped(db, { tenantId }).update(notificationRules, { enabled }, eq(notificationRules.id, id));

export const removeRule = async (db: Db, tenantId: string, id: string) => {
  await scoped(db, { tenantId }).remove(notificationEvents, eq(notificationEvents.ruleId, id));
  await scoped(db, { tenantId }).remove(notificationRules, eq(notificationRules.id, id));
};

/** Ends an A/B test: only the chosen message stays. */
export const chooseWinner = async (db: Db, tenantId: string, id: string, variantKey: string) => {
  const [rule] = (await scoped(db, { tenantId }).select(notificationRules, eq(notificationRules.id, id)).limit(1)).map(toRule);
  const win = rule?.variants.find((v) => v.key === variantKey);
  if (!rule || !win) throw new NotificationError("That message is not in this rule.");
  await scoped(db, { tenantId }).update(notificationRules, { variants: JSON.stringify([win]) }, eq(notificationRules.id, id));
};

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const subjectOf = (userId: string) => sha(`subject:${userId}`);

/** The same person always gets the same message of a rule. */
export const variantFor = (ruleId: string, userId: string, variants: Variant[]): Variant => {
  const n = parseInt(sha(`${ruleId}:${userId}`).slice(0, 8), 16);
  return variants[n % variants.length] as Variant;
};

export type NotificationContext = { userId: string; isPaid: boolean; credits: number; accountCreatedAt: Date; now?: Date;
  /** false for a Master or a Master viewing as a customer: the banner shows but is not counted. */
  record?: boolean };

/** The rule's conditions, without the frequency cap. */
export const ruleApplies = (r: Rule, c: NotificationContext): boolean => {
  const now = (c.now ?? new Date()).getTime();
  if (!r.enabled || r.variants.length === 0) return false;
  if (r.startsAt && now < r.startsAt.getTime()) return false;
  if (r.endsAt && now > r.endsAt.getTime()) return false;
  if (r.audience === "free" && c.isPaid) return false;
  if (r.audience === "paid" && !c.isPaid) return false;
  if (r.trigger === "credits_low") return c.credits <= r.triggerValue;
  if (r.trigger === "new_signup") return now - c.accountCreatedAt.getTime() <= r.triggerValue * 86_400_000;
  return true;
};

export const recordEvent = (db: Db, tenantId: string, ruleId: string, variantKey: string, event: "view" | "click" | "dismiss", userId: string) =>
  scoped(db, { tenantId }).insert(notificationEvents, { id: randomUUID(), ruleId, variantKey, event, subject: subjectOf(userId) });

export type Shown = { ruleId: string; variantKey: string; text: string; ctaLabel: string; href: string };

/** The first rule that applies to this person and was not dismissed within its "show again after" time. Records one view per window. */
export const pickNotification = async (db: Db, tenantId: string, c: NotificationContext): Promise<Shown | null> => {
  const now = c.now ?? new Date();
  const subject = subjectOf(c.userId);
  for (const rule of await listRules(db, tenantId)) {
    if (!ruleApplies(rule, c)) continue;
    const since = new Date(now.getTime() - rule.frequencyHours * 3_600_000);
    const recent = await scoped(db, { tenantId }).select(notificationEvents, and(eq(notificationEvents.ruleId, rule.id), eq(notificationEvents.subject, subject), gt(notificationEvents.createdAt, since)));
    if (recent.some((e) => e.event === "dismiss")) continue;
    const v = variantFor(rule.id, c.userId, rule.variants);
    if (c.record !== false && !recent.some((e) => e.event === "view")) await recordEvent(db, tenantId, rule.id, v.key, "view", c.userId);
    return { ruleId: rule.id, variantKey: v.key, text: v.text, ctaLabel: v.ctaLabel, href: v.href };
  }
  return null;
};

export type VariantStats = { key: string; text: string; views: number; clicks: number; dismissals: number; clickRate: number };

export const ruleStats = async (db: Db, tenantId: string, rule: Rule): Promise<VariantStats[]> => {
  const events = await scoped(db, { tenantId }).select(notificationEvents, eq(notificationEvents.ruleId, rule.id)).orderBy(desc(notificationEvents.createdAt)).limit(20000);
  return rule.variants.map((v) => {
    const mine = events.filter((e) => e.variantKey === v.key);
    const views = mine.filter((e) => e.event === "view").length;
    const clicks = mine.filter((e) => e.event === "click").length;
    return { key: v.key, text: v.text, views, clicks, dismissals: mine.filter((e) => e.event === "dismiss").length, clickRate: views ? Math.round((clicks / views) * 1000) / 10 : 0 };
  });
};

/** Where a click goes: the link the Master saved for that variant, never a link from the address bar. */
export const clickTarget = async (db: Db, tenantId: string, ruleId: string, variantKey: string): Promise<string | null> => {
  const [r] = (await scoped(db, { tenantId }).select(notificationRules, eq(notificationRules.id, ruleId)).limit(1)).map(toRule);
  return r?.variants.find((v) => v.key === variantKey)?.href || null;
};
