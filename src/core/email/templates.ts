import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { GENERAL_KEYS, GENERAL_SAMPLE } from "./general-tags.ts";
import type { Mail } from "./send.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class TemplateError extends Error {}

export const TEMPLATE_KINDS = ["magic_link", "free_backdrop", "delivery", "payment_failed"] as const;
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];
export type Template = { subject: string; text: string };

type Def = { label: string; when: string; defaults: Template; placeholders: Record<string, string>; sample: Record<string, string> };

/** The wording each email starts with. A saved template replaces it; "Reset to default" returns here. `link` must stay in the text. */
export const TEMPLATE_DEFS: Record<TemplateKind, Def> = {
  magic_link: {
    label: "Sign-in link",
    when: "Sent when someone asks for a sign-in or sign-up link.",
    defaults: {
      subject: "Your sign-in link",
      text: "Use this link to sign in. It works once and expires in {{minutes}} minutes.\n\n{{link}}\n\nIf you did not ask for it, you can ignore this email.\n",
    },
    placeholders: { link: "the sign-in address (required)", minutes: "how long the link works" },
    sample: { link: "https://example.com/sign-in/abc123", minutes: "15" },
  },
  free_backdrop: {
    label: "Free backdrop link",
    when: "Sent when someone makes a free backdrop on the home page. The link downloads the sample and confirms their email address.",
    defaults: {
      subject: "Your {{brandName}} backdrop is ready",
      text: "Hi {{name}},\n\nYour backdrop for {{brandName}} is ready. Open this link to download it and confirm your email address:\n\n{{link}}\n\nThe link works once and expires in {{hours}} hours. If you did not ask for it, you can ignore this email.\n",
    },
    placeholders: { link: "the download and confirmation address (required)", brandName: "the brand name on the backdrop", name: "the name the person typed", hours: "how long the link works" },
    sample: { link: "https://example.com/sign-in/abc123", brandName: "Acme", name: "Alex", hours: "24" },
  },
  delivery: {
    label: "Backdrop delivery",
    when: "Sent when a customer's backdrop is paid.",
    defaults: {
      subject: "Your {{brandName}} backdrop is ready",
      text: "Your backdrop for {{brandName}} is ready.\n\nSign in and download it here:\n{{link}}\n",
    },
    placeholders: { link: "the page to download it (required)", brandName: "the brand name on the backdrop" },
    sample: { link: "https://example.com/app/backscreen/123", brandName: "Acme" },
  },
  payment_failed: {
    label: "Payment failed",
    when: "Sent once when a renewal payment fails.",
    defaults: {
      subject: "Your {{siteName}} payment did not go through",
      text: "We could not take the payment for your {{planName}} plan.\n\nYour plan keeps working until {{graceDate}}. Please update your payment method before then:\n{{link}}\n",
    },
    placeholders: { link: "the payment method page (required)", siteName: "your business name", planName: "the plan", graceDate: "the last day the plan keeps working" },
    sample: { link: "https://example.com/app/payment-method", siteName: "Acme", planName: "Pro", graceDate: "2026-12-31" },
  },
};

/** Sample values for the Preview button: the own tags of each email plus the general ones. */
export const sampleFor = (kind: TemplateKind): Record<string, string> => ({ ...GENERAL_SAMPLE, ...TEMPLATE_DEFS[kind].sample });

export const isTemplateKind = (k: string): k is TemplateKind => (TEMPLATE_KINDS as readonly string[]).includes(k);

const PLACEHOLDER = /\{\{\s*([A-Za-z]+)\s*\}\}/g;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const fill = (text: string, vars: Record<string, string>): string => text.replace(PLACEHOLDER, (_m, name: string) => vars[name] ?? "");

/** Checks what the Master typed. Throws TemplateError with a message that is safe to show. */
export const validateTemplate = (kind: TemplateKind, raw: Template): Template => {
  const def = TEMPLATE_DEFS[kind];
  const subject = raw.subject.replace(/\r/g, "").trim();
  const text = raw.text.replace(/\r\n?/g, "\n").trim() + "\n";
  if (!subject || subject.length > 150 || subject.includes("\n")) throw new TemplateError("The subject is one line of up to 150 characters.");
  if (text.trim().length === 0 || text.length > 5000) throw new TemplateError("The message is required and can be up to 5000 characters.");
  const allowed = [...Object.keys(def.placeholders), ...GENERAL_KEYS.filter((k) => !(k in def.placeholders))];
  for (const part of [subject, text]) {
    for (const m of part.matchAll(PLACEHOLDER)) {
      if (!allowed.includes(m[1]!)) throw new TemplateError(`{{${m[1]}}} is not available here. You can use: ${allowed.map((a) => `{{${a}}}`).join(", ")}.`);
    }
  }
  if (!/\{\{\s*link\s*\}\}/.test(text)) throw new TemplateError("The message must contain {{link}}, or the customer cannot use the email.");
  return { subject, text };
};

/** The email for a template and its values: plain text, plus an HTML version made from the same text (escaped, paragraphs, links). */
export const renderTemplate = (template: Template, vars: Record<string, string>, to: string): Mail => {
  const clean = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, v.replace(/[\r\n]+/g, " ")]));
  const subject = fill(template.subject, clean).slice(0, 200);
  const text = fill(template.text, vars);
  const html = text
    .trim()
    .split(/\n{2,}/)
    .map((para) => {
      const body = esc(para).replace(/https?:\/\/[^\s<]+/g, (url) => {
        const trail = /[.,;:!?)]+$/.exec(url)?.[0] ?? "";
        const bare = trail ? url.slice(0, -trail.length) : url;
        return `<a href="${bare}">${bare}</a>${trail}`;
      });
      return `<p>${body.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
  return { to, subject, text, html };
};

const NAMESPACE = "email_templates";
type Stored = Partial<Record<TemplateKind, Template>>;

const readStored = async (db: Db, tenantId: string, key: Buffer): Promise<Stored> => (await getTenantConfig<Stored>(db, tenantId, NAMESPACE, key)) ?? {};

/** The saved template for one email, or undefined when it still uses the default wording. A read problem also gives undefined, so mail is never blocked by it. */
export const loadTemplate = async (db: Db, tenantId: string, kind: TemplateKind, key: Buffer): Promise<Template | undefined> => {
  try {
    const t = (await readStored(db, tenantId, key))[kind];
    return t && typeof t.subject === "string" && typeof t.text === "string" ? t : undefined;
  } catch (e) {
    console.error("[email] saved template could not be read:", e instanceof Error ? e.message : e);
    return undefined;
  }
};

export const getTemplates = async (db: Db, tenantId: string, key: Buffer): Promise<Record<TemplateKind, Template & { custom: boolean }>> => {
  const stored = await readStored(db, tenantId, key);
  return Object.fromEntries(TEMPLATE_KINDS.map((k) => [k, stored[k] ? { ...stored[k]!, custom: true } : { ...TEMPLATE_DEFS[k].defaults, custom: false }])) as Record<TemplateKind, Template & { custom: boolean }>;
};

/** Saves one template. Text identical to the default is stored as "no change", so default wording updates still reach it. */
export const saveTemplate = async (db: Db, tenantId: string, kind: TemplateKind, raw: Template, key: Buffer): Promise<void> => {
  const t = validateTemplate(kind, raw);
  const d = TEMPLATE_DEFS[kind].defaults;
  const stored = await readStored(db, tenantId, key);
  if (t.subject === d.subject.trim() && t.text === d.text) delete stored[kind];
  else stored[kind] = t;
  await setTenantConfig(db, tenantId, NAMESPACE, stored, key);
};

export const resetTemplate = async (db: Db, tenantId: string, kind: TemplateKind, key: Buffer): Promise<void> => {
  const stored = await readStored(db, tenantId, key);
  delete stored[kind];
  await setTenantConfig(db, tenantId, NAMESPACE, stored, key);
};
