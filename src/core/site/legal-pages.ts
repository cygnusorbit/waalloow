import type { MySql2Database } from "drizzle-orm/mysql2";
import { patchExtra, readExtra } from "./extra.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class LegalPageError extends Error {}

export const LEGAL_KINDS = ["privacy", "terms", "cookies", "generated"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];
export const LEGAL_TITLES: Record<LegalKind, string> = { privacy: "Privacy policy", terms: "Terms", cookies: "Cookie policy", generated: "Generated content terms" };
export const MAX_LEGAL_LENGTH = 30000;

export const isLegalKind = (s: string): s is LegalKind => (LEGAL_KINDS as readonly string[]).includes(s);

type Who = { name: string; email: string };

/**
 * Starter wording shown until the Master writes their own. It is plain text and says so on the page it creates:
 * a lawyer must review it before launch (plan section 8 and open question on legal review).
 */
export const starterText = (kind: LegalKind, who: Who): string => {
  const name = who.name || "this site";
  const contact = who.email ? `You can write to us at ${who.email}.` : "You can contact us through the contact details on this site.";
  if (kind === "cookies")
    return `Cookie policy\n\n${name} uses only the cookies it needs to work. They keep you signed in and remember your choice about cookies. They are not used to track you across other sites.\n\nIf we add optional cookies later, such as analytics, we will ask you first and you can say no.\n\n${contact}`;
  if (kind === "generated")
    return `Generated content terms\n\nThese terms cover pictures, logos and other files you make with CreativeStudio on ${name}, including the AI tools.\n\nYour words. What you type is sent to an image service so it can make your file. Do not type names of brands, characters or people you have no right to use, or anything unlawful. ${name} may refuse a request, and a refused request costs nothing.\n\nThe result. You may use what you make for your own business and projects. AI can make results that look like something that already exists, so a logo or picture may resemble another mark or work by chance.\n\nTrademarks. ${name} does not search trademark registers or check whether a logo is free to use. Before you rely on a logo, check that it does not copy another mark in your country and line of business. You are responsible for that check and for how you use the result. We give no guarantee about ownership of AI-made results and no indemnity.\n\nYour own files. You confirm you may use the pictures and logos you upload.\n\n${contact}`;
  if (kind === "terms")
    return `Terms\n\nBy using ${name} you agree to these terms.\n\nWhat we provide. ${name} lets you create video-call backdrops and related images. Free samples are watermarked. Paid files are for your own use.\n\nYour account. Keep your sign-in secure. You are responsible for what is done with your account.\n\nPayments and refunds. Prices are shown before you pay. Credits do not expire. If something is wrong with an order, contact us and we will put it right or refund it.\n\nYour content. You keep the rights to the logos and text you give us. You confirm you may use them.\n\nChanges. We may update these terms. The date of the latest version is shown by the site owner.\n\n${contact}`;
  return `Privacy policy\n\n${name} respects your privacy. This page says what we collect and why.\n\nWhat we collect. Your email address to sign you in, the brand details and logo you give us to make your backdrop, and records of your orders and credits.\n\nWhy. To provide the service, take payment, and send you what you ordered. We send marketing email only if you agreed, and every message has an unsubscribe link.\n\nWho sees it. Our payment provider handles card payments. We do not sell your data.\n\nHeadshots. A photo you upload for Headshots is sent to our image provider to make your result. We do not save the photo, and we do not use it to train AI. The provider may keep it for a short time under its own terms. The finished headshot stays in My Files until you delete it, and you can download or delete it with the rest of your data.\n\nYour choices. You can download or delete your data from Account settings at any time, and unsubscribe from marketing email.\n\n${contact}`;
};

export const validateLegalPageText = (text: string): string => {
  const t = text.replace(/\r\n/g, "\n").trim();
  if (t.length > MAX_LEGAL_LENGTH) throw new LegalPageError(`A legal page can be at most ${MAX_LEGAL_LENGTH} characters.`);
  return t;
};

type Stored = Partial<Record<LegalKind, string>>;

/** The page text and whether it is the Master's own (or the starter wording). */
export const getLegalPage = async (db: Db, tenantId: string, kind: LegalKind, who: Who): Promise<{ text: string; custom: boolean }> => {
  const stored = ((await readExtra(db, tenantId)).legalPages ?? {}) as Stored;
  const own = stored[kind];
  return typeof own === "string" && own.trim() ? { text: own, custom: true } : { text: starterText(kind, who), custom: false };
};

/**
 * Saves the three pages. An empty text, or the starter wording left as it was shown in the form, puts that
 * page back to the starter wording, so saving one page never turns the other two into "your text".
 */
export const saveLegalPages = async (db: Db, tenantId: string, input: Record<LegalKind, string>, who: Who): Promise<void> => {
  const next: Stored = {};
  for (const k of LEGAL_KINDS) {
    const t = validateLegalPageText(input[k] ?? "");
    if (t && t !== validateLegalPageText(starterText(k, who))) next[k] = t;
  }
  await patchExtra(db, tenantId, "legalPages", next);
};
