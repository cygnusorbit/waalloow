import { and, desc, eq, gte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { writeAudit } from "../audit/log.ts";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { auditLog } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class ModerationError extends Error {}

/** What the customer is told. It never names the word that matched, so the list cannot be probed one word at a time. */
export const REFUSED_MESSAGE = "We can't make that. Please remove brand, character or protected names and try again. Nothing was charged.";
export const REFUSED_ACTION = "moderation.refused";
const NAMESPACE = "moderation";
const MAX_ENTRIES = 500;
const MAX_ENTRY_LENGTH = 60;

/**
 * Starting list only: well-known brands and characters that people often ask for and that we do not want in logos, posters or pictures.
 * The Master edits the list on the Moderation page; a saved list replaces this one. It is a starting point, not a complete list,
 * and it does not catch look-alike marks.
 */
export const DEFAULT_BLOCKED: readonly string[] = [
  "Disney", "Mickey Mouse", "Marvel", "Pixar", "Nintendo", "Pokemon", "Pikachu", "Mario", "Zelda", "Sony", "PlayStation", "Xbox", "Lego", "Minecraft", "Fortnite",
  "Batman", "Superman", "Spider-Man", "Star Wars", "Harry Potter", "Hogwarts", "Hello Kitty", "Barbie", "Simpsons",
  "Nike", "Adidas", "Puma", "Gucci", "Louis Vuitton", "Chanel", "Prada", "Hermes", "Rolex", "Ferrari", "Lamborghini", "Porsche", "Mercedes", "BMW", "Tesla", "Harley-Davidson",
  "Coca-Cola", "Pepsi", "McDonald's", "Starbucks", "Red Bull", "Google", "Microsoft", "Facebook", "Instagram", "WhatsApp", "TikTok", "YouTube", "Netflix", "Spotify", "Samsung", "PayPal", "Mastercard",
  "NASA", "FIFA", "Olympics", "NFL", "NBA",
];

const strip = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Lower case, no accents, every run of other characters becomes one space. */
export const normalise = (s: string) => strip(s).replace(/[^a-z0-9]+/g, " ").trim();
const compact = (s: string) => normalise(s).replace(/ /g, "");

/** The first listed word or phrase found in the text, or null. Whole words and phrases match; long entries also match when spaces are left out ("coca cola"). */
export const findBlocked = (text: string, list: readonly string[]): string | null => {
  const padded = ` ${normalise(text)} `;
  const squeezed = compact(text);
  for (const entry of list) {
    const n = normalise(entry);
    if (!n) continue;
    if (padded.includes(` ${n} `)) return entry;
    const c = n.replace(/ /g, "");
    if (c.length >= 7 && squeezed.includes(c)) return entry;
  }
  return null;
};

/** Reads a typed list: one word or phrase per line. Empty lines are dropped and repeats are kept once. */
export const parseBlockedList = (raw: string): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of raw.replace(/\r\n/g, "\n").split("\n")) {
    const t = line.replace(/\s+/g, " ").trim();
    if (!t) continue;
    if (t.length > MAX_ENTRY_LENGTH) throw new ModerationError(`Each entry can be at most ${MAX_ENTRY_LENGTH} characters.`);
    if (!normalise(t)) throw new ModerationError(`"${t}" has no letters or numbers.`);
    const k = normalise(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  if (out.length > MAX_ENTRIES) throw new ModerationError(`The list can hold at most ${MAX_ENTRIES} entries.`);
  return out;
};

export const getBlockedWords = async (db: Db, tenantId: string, key: Buffer): Promise<{ words: string[]; custom: boolean }> => {
  const v = await getTenantConfig<{ blocked?: unknown }>(db, tenantId, NAMESPACE, key);
  if (v && Array.isArray(v.blocked)) return { words: v.blocked.filter((w): w is string => typeof w === "string"), custom: true };
  return { words: [...DEFAULT_BLOCKED], custom: false };
};

/** An empty box, or the starting list left as it was shown, goes back to the starting list. */
export const saveBlockedWords = async (db: Db, tenantId: string, raw: string, key: Buffer): Promise<{ count: number; custom: boolean }> => {
  const words = parseBlockedList(raw);
  const same = words.length === DEFAULT_BLOCKED.length && words.every((w, i) => w === DEFAULT_BLOCKED[i]);
  if (words.length === 0 || same) {
    await setTenantConfig(db, tenantId, NAMESPACE, {}, key);
    return { count: DEFAULT_BLOCKED.length, custom: false };
  }
  await setTenantConfig(db, tenantId, NAMESPACE, { blocked: words }, key);
  return { count: words.length, custom: true };
};

export type RefusalReason = "blocked-word" | "image-service";

/** Records a refused request. The text the person typed is never stored; for a listed word only the list entry is. */
export const recordRefusal = (db: Db, tenantId: string, userId: string, detail: { tool: string; reason: RefusalReason; entry?: string }) =>
  writeAudit(db, tenantId, { actorId: userId, action: REFUSED_ACTION, target: detail.tool, detail });

/** Checks the texts a person typed. Throws ModerationError with the customer message when one holds a listed word. */
export const assertAllowed = async (db: Db, args: { tenantId: string; userId: string; tool: string; texts: readonly string[]; key: Buffer }): Promise<void> => {
  const { words } = await getBlockedWords(db, args.tenantId, args.key);
  for (const text of args.texts) {
    const entry = findBlocked(text, words);
    if (entry) {
      await recordRefusal(db, args.tenantId, args.userId, { tool: args.tool, reason: "blocked-word", entry });
      throw new ModerationError(REFUSED_MESSAGE);
    }
  }
};

export type Refusal = { id: string; when: Date; tool: string; reason: string; entry: string };

/** The latest refused requests and how many there were in the last `days` days. */
export const listRefusals = async (db: Db, tenantId: string, days = 30, limit = 25): Promise<{ total: number; byReason: Record<string, number>; latest: Refusal[] }> => {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await scoped(db, { tenantId })
    .select(auditLog, and(eq(auditLog.action, REFUSED_ACTION), gte(auditLog.createdAt, since)))
    .orderBy(desc(auditLog.createdAt))
    .limit(5000);
  const byReason: Record<string, number> = {};
  const detail = (r: (typeof rows)[number]) => (r.detail ?? {}) as { reason?: string; entry?: string };
  for (const r of rows) byReason[detail(r).reason ?? "unknown"] = (byReason[detail(r).reason ?? "unknown"] ?? 0) + 1;
  return { total: rows.length, byReason, latest: rows.slice(0, limit).map((r) => ({ id: r.id, when: r.createdAt, tool: r.target ?? "", reason: detail(r).reason ?? "", entry: detail(r).entry ?? "" })) };
};

/** True when this person has accepted the generated content terms for Logo designer. */
export const TERMS_ACTION = "creativestudio.logo-terms";
export const hasAcceptedTerms = async (db: Db, tenantId: string, userId: string): Promise<boolean> => {
  const rows = await scoped(db, { tenantId }).select(auditLog, and(eq(auditLog.action, TERMS_ACTION), eq(auditLog.actorId, userId))).limit(1);
  return rows.length > 0;
};
export const recordTermsAccepted = (db: Db, tenantId: string, userId: string) => writeAudit(db, tenantId, { actorId: userId, action: TERMS_ACTION, target: "generated-content-terms" });

/** Headshots: a person accepts the photo notice once (what is sent, what is kept, no training). Also audit-log based, per person. */
export const HEADSHOT_CONSENT_ACTION = "creativestudio.headshots-consent";
export const hasHeadshotConsent = async (db: Db, tenantId: string, userId: string): Promise<boolean> => {
  const rows = await scoped(db, { tenantId }).select(auditLog, and(eq(auditLog.action, HEADSHOT_CONSENT_ACTION), eq(auditLog.actorId, userId))).limit(1);
  return rows.length > 0;
};
export const recordHeadshotConsent = (db: Db, tenantId: string, userId: string) => writeAudit(db, tenantId, { actorId: userId, action: HEADSHOT_CONSENT_ACTION, target: "headshots-photo-notice" });
