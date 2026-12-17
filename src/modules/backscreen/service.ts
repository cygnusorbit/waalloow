import { randomUUID } from "node:crypto";
import { and, count, desc, eq, gte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { Assistant, LoopProvider } from "../../core/ai/mcp-extras.ts";
import type { ImageProvider } from "../../core/ai/image-provider.ts";
import { AiBudgetError, metered, resolveImageProvider } from "../../core/ai/usage.ts";
import { makeWatermarkedSample } from "../../core/ai/watermark.ts";
import { compositeLogo } from "../../core/imaging/compositor.ts";
import { toExportJpeg } from "../../core/imaging/export.ts";
import { cleanLogo, makeWordmark, validateLogoFile } from "../../core/imaging/logo.ts";
import { writeAudit } from "../../core/audit/log.ts";
import { getTenantConfig } from "../../core/config/tenant-config.ts";
import { bsProjects, orders, payments, plans, user } from "../../core/db/schema.ts";
import { pickBackdropPlan } from "../../core/plans/backdrop.ts";
import { scoped } from "../../core/db/scoped.ts";
import { getUserPlan, limitFor } from "../../core/subscriptions/service.ts";
import { absoluteTarget, funnelTarget } from "../../core/engage/funnel.ts";
import { composeDeliveryEmail, type Mailer } from "../../core/email/send.ts";
import { generalVars } from "../../core/email/general-vars.ts";
import { loadTemplate } from "../../core/email/templates.ts";
import { computeTotals, type TaxMode } from "../../core/payments/money.ts";
import { fulfillCreditOrder } from "../../core/payments/credit-packs.ts";
import { issueInvoice } from "../../core/billing/invoices.ts";
import { pushGhlEvent } from "../../core/ghl/events.ts";
import type { TenantStorage } from "../../core/storage/local.ts";
import type { PaymentGateway } from "../../core/payments/types.ts";
import { getOps } from "../../core/ops/ops.ts";
import { emitEvent } from "../../core/webhooks/webhooks.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const STYLES = ["modern-office", "cozy-library", "industrial-loft", "bright-studio"] as const;
export type Style = (typeof STYLES)[number];

export const SAMPLES_PER_DAY = 5;

export type Deps = {
  db: Db;
  storage: TenantStorage;
  provider: ImageProvider;
  mailer: Mailer | null;
  /** Finds the mailer for a tenant: its saved SMTP settings, the platform's, then the environment. Used when set; `mailer` is the fallback. */
  getMailer?: (tenantId: string) => Promise<Mailer | null>;
  secretsKey: Buffer;
  /** e.g. https://app.example.com, used in emails */
  baseUrl: string;
  /** Optional AI helpers. Null or missing means the feature is not set up. */
  loop?: LoopProvider | null;
  assistant?: Assistant | null;
  /** The online payment gateway this tenant has switched on, if any. Without one, payment is manual. */
  onlineGateway?: (tenantId: string) => Promise<{ gateway: PaymentGateway; config: Record<string, unknown> } | null>;
};

export type BackscreenErrorCode = "invalid_input" | "not_found" | "limit" | "not_purchased" | "already_paid";

export class BackscreenError extends Error {
  code: BackscreenErrorCode;
  constructor(code: BackscreenErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export type ProjectInput = { brandName: string; brandColor: string; style: string };

export const validateInput = (raw: ProjectInput): { brandName: string; brandColor: string; style: Style } => {
  const brandName = raw.brandName.trim();
  if (brandName.length < 1 || brandName.length > 80) throw new BackscreenError("invalid_input", "Brand name must be 1 to 80 characters.");
  if (!/^#[0-9a-fA-F]{6}$/.test(raw.brandColor)) throw new BackscreenError("invalid_input", "Pick a colour like #336699.");
  if (!(STYLES as readonly string[]).includes(raw.style)) throw new BackscreenError("invalid_input", "Pick one of the room styles.");
  return { brandName, brandColor: raw.brandColor.toLowerCase(), style: raw.style as Style };
};

const keyFor = (projectId: string, kind: "sample" | "final") => `bs/${projectId}/${kind === "sample" ? "sample.jpg" : "final.jpg"}`;
const legacyFinalKey = (projectId: string) => `bs/${projectId}/final.png`;

/** The full-quality image bytes, new JPG or an older PNG. Not access-checked: callers must check ownership and payment. */
export const loadFinalImage = async (deps: Deps, tenantId: string, projectId: string): Promise<Buffer | null> =>
  (await deps.storage.get(tenantId, keyFor(projectId, "final"))) ?? (await deps.storage.get(tenantId, legacyFinalKey(projectId)));

export type BackscreenSettings = {
  price: { amount: number; currency: string };
  taxRateBp: number;
  taxMode: TaxMode;
  manualInstructions: string;
};

export const DEFAULT_SETTINGS: BackscreenSettings = {
  price: { amount: 499, currency: "USD" },
  taxRateBp: 0,
  taxMode: "exclusive",
  manualInstructions: "Pay by bank transfer, then we will release your file.",
};

/** The price of one backdrop: the first Active Single Payment plan (Plans and pricing, One-Time tab). Until there is one, the starting price is used. */
export const getBackdropPrice = async (db: Db, tenantId: string, secretsKey: Buffer): Promise<{ amount: number; currency: string; fromPlan: boolean }> => {
  const plan = pickBackdropPlan(await db.select().from(plans));
  if (plan) return { amount: plan.priceAmount, currency: plan.priceCurrency, fromPlan: true };
  const stored = await getTenantConfig<Partial<BackscreenSettings>>(db, tenantId, "backscreen", secretsKey);
  return { ...DEFAULT_SETTINGS.price, ...stored?.price, fromPlan: false };
};

export const getSettings = async (deps: Deps, tenantId: string): Promise<BackscreenSettings> => {
  const stored = await getTenantConfig<Partial<BackscreenSettings>>(deps.db, tenantId, "backscreen", deps.secretsKey);
  const { amount, currency } = await getBackdropPrice(deps.db, tenantId, deps.secretsKey);
  return { ...DEFAULT_SETTINGS, ...stored, price: { amount, currency } };
};

/** Creates the project, generates the full-quality image (kept private) and a watermarked sample. */
export const createProjectWithSample = async (deps: Deps, args: { tenantId: string; userId: string; input: ProjectInput; logo?: Buffer | null }): Promise<string> => {
  const input = validateInput(args.input);
  if (args.logo) {
    try {
      await validateLogoFile(args.logo);
    } catch (e) {
      throw new BackscreenError("invalid_input", (e as Error).message);
    }
  }
  const s = scoped(deps.db, { tenantId: args.tenantId });

  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const [recent] = await deps.db
    .select({ n: count() })
    .from(bsProjects)
    .where(and(eq(bsProjects.tenantId, args.tenantId), eq(bsProjects.userId, args.userId), gte(bsProjects.createdAt, since)));
  const allowed = limitFor(await getUserPlan(deps.db, args.tenantId, args.userId), "bs.samples_per_day", (await getOps(deps.db, args.tenantId, deps.secretsKey)).freeTries);
  if (Number(recent?.n ?? 0) >= allowed) throw new BackscreenError("limit", `You can create ${allowed} samples a day on your plan. Try again tomorrow, or upgrade for more.`);

  // The AI draws an empty wall; our compositor places the logo, so the logo is never redrawn or misspelt.
  const provider = await resolveImageProvider(deps.db, args.tenantId, deps.secretsKey, deps.provider);
  let scene: Buffer;
  try {
    scene = await metered(deps.db, { tenantId: args.tenantId, module: "backscreen", action: "image", provider: provider.key, key: deps.secretsKey }, () => provider.generateBackdrop({ ...input, width: 1920, height: 1080 }));
  } catch (e) {
    if (e instanceof AiBudgetError) throw new BackscreenError("limit", e.message);
    throw e;
  }
  const logoPng = args.logo ? await cleanLogo(args.logo) : await makeWordmark(input.brandName);
  const { image } = await compositeLogo(scene, logoPng, { wallColor: input.brandColor });
  const finalJpg = await toExportJpeg(image);
  const sample = await makeWatermarkedSample(image);

  const id = randomUUID();
  await deps.storage.put(args.tenantId, keyFor(id, "final"), finalJpg);
  await deps.storage.put(args.tenantId, keyFor(id, "sample"), sample);
  await deps.storage.put(args.tenantId, `bs/${id}/scene.png`, scene);
  await deps.storage.put(args.tenantId, `bs/${id}/logo.png`, logoPng);
  await s.insert(bsProjects, { id, userId: args.userId, ...input, status: "sample_ready" });
  await emitEvent(deps.db, args.tenantId, "backdrop.created", { projectId: id, userId: args.userId, brandName: input.brandName, style: input.style }, deps.secretsKey);
  return id;
};

export const listProjects = (db: Db, tenantId: string, userId: string) =>
  scoped(db, { tenantId }).select(bsProjects, eq(bsProjects.userId, userId)).orderBy(desc(bsProjects.createdAt));

export const getOwnedProject = async (db: Db, tenantId: string, userId: string, projectId: string) => {
  const [p] = await scoped(db, { tenantId }).select(bsProjects, and(eq(bsProjects.id, projectId), eq(bsProjects.userId, userId))).limit(1);
  if (!p) throw new BackscreenError("not_found", "Backdrop not found.");
  return p;
};

/** The sample is always visible to its owner. The full-quality file only after payment. */
export const readFile = async (deps: Deps, args: { tenantId: string; userId: string; projectId: string; kind: "sample" | "final"; mirror?: boolean }) => {
  const p = await getOwnedProject(deps.db, args.tenantId, args.userId, args.projectId);
  if (args.kind === "final" && p.status !== "purchased") throw new BackscreenError("not_purchased", "Buy this backdrop to download the full-quality file.");
  let data = args.kind === "final" ? await loadFinalImage(deps, args.tenantId, p.id) : await deps.storage.get(args.tenantId, keyFor(p.id, "sample"));
  if (!data) throw new BackscreenError("not_found", "File not found.");
  if (args.kind === "final") data = await toExportJpeg(data, { mirror: args.mirror }); // always 1920x1080 JPG, also for older PNG files
  const safe = p.brandName.replace(/[^A-Za-z0-9._-]+/g, "-");
  return { data, contentType: "image/jpeg", filename: `${safe}-backdrop${args.mirror ? "-mirrored" : ""}.jpg` };
};

const isDuplicate = (e: unknown) => {
  const err = e as { code?: string; errno?: number; cause?: { code?: string; errno?: number } };
  return err?.code === "ER_DUP_ENTRY" || err?.errno === 1062 || err?.cause?.code === "ER_DUP_ENTRY" || err?.cause?.errno === 1062;
};

export type PurchaseStart = { orderId: string; total: number; currency: string; instructions: string; redirectUrl?: string };

/** Creates (or returns the existing) pending order for a project. Pays online when the tenant has a gateway on, else manually. */
export const startPurchase = async (deps: Deps, args: { tenantId: string; userId: string; projectId: string }): Promise<PurchaseStart> => {
  const project = await getOwnedProject(deps.db, args.tenantId, args.userId, args.projectId);
  if (project.status === "purchased") throw new BackscreenError("already_paid", "This backdrop is already purchased.");
  const settings = await getSettings(deps, args.tenantId);
  const totals = computeTotals(settings.price.amount, settings.taxRateBp, settings.taxMode);
  const s = scoped(deps.db, { tenantId: args.tenantId });
  const online = (await deps.onlineGateway?.(args.tenantId)) ?? null;
  const provider = online ? online.gateway.provider : "manual";

  let orderId = project.orderId;
  if (!orderId) {
    orderId = randomUUID();
    try {
      await deps.db.transaction(async (tx) => {
        await tx.insert(orders).values({
          id: orderId as string,
          tenantId: args.tenantId,
          userId: args.userId,
          status: "pending",
          currency: settings.price.currency,
          subtotal: totals.subtotal,
          tax: totals.tax,
          total: totals.total,
          taxMode: settings.taxMode,
          idempotencyKey: `bs:${project.id}`,
        });
        await tx.insert(payments).values({
          id: randomUUID(),
          tenantId: args.tenantId,
          orderId: orderId as string,
          provider,
          providerRef: `${provider}:${orderId}`,
          method: online ? "card" : "bank_transfer",
          status: "pending",
          amount: totals.total,
          currency: settings.price.currency,
        });
        await tx.update(bsProjects).set({ status: "awaiting_payment", orderId }).where(and(eq(bsProjects.id, project.id), eq(bsProjects.tenantId, args.tenantId)));
      });
    } catch (e) {
      if (!isDuplicate(e)) throw e;
      const [existing] = await s.select(orders, eq(orders.idempotencyKey, `bs:${project.id}`)).limit(1);
      if (!existing) throw e;
      orderId = existing.id;
    }
  }

  const result: PurchaseStart = { orderId, total: totals.total, currency: settings.price.currency, instructions: `${settings.manualInstructions}\nReference: ${orderId}` };
  if (online) {
    const [buyer] = await deps.db.select({ email: user.email }).from(user).where(eq(user.id, args.userId)).limit(1);
    const funnelPurchase = await funnelTarget(deps.db, args.tenantId, "afterPurchase");
    const checkout = await online.gateway.createCheckout(
      {
        tenantId: args.tenantId,
        orderId,
        amount: totals.total,
        currency: settings.price.currency,
        customerEmail: buyer?.email ?? "",
        description: `Backdrop for ${project.brandName}`,
        successUrl: funnelPurchase ? absoluteTarget(funnelPurchase, deps.baseUrl) : `${deps.baseUrl}/app/backscreen/${project.id}`,
        cancelUrl: `${deps.baseUrl}/app/backscreen/${project.id}`,
      },
      online.config,
    );
    if (checkout.kind === "redirect") result.redirectUrl = checkout.url;
  }
  return result;
};

/** Admin action: confirms payment, unlocks the file and sends the delivery email. Safe to call twice. */
export const markOrderPaid = async (deps: Deps, args: { tenantId: string; orderId: string; actorId: string }) => {
  const alreadyPaid = await deps.db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(and(eq(orders.id, args.orderId), eq(orders.tenantId, args.tenantId))).for("update");
    if (!order) throw new BackscreenError("not_found", "Order not found.");
    if (order.status === "paid") return true;
    if (order.status !== "pending") throw new BackscreenError("invalid_input", `A ${order.status} order cannot be marked paid.`);
    await tx.update(orders).set({ status: "paid" }).where(eq(orders.id, order.id));
    await tx.update(payments).set({ status: "succeeded" }).where(and(eq(payments.orderId, order.id), eq(payments.tenantId, args.tenantId)));
    await tx.update(bsProjects).set({ status: "purchased" }).where(and(eq(bsProjects.orderId, order.id), eq(bsProjects.tenantId, args.tenantId)));
    return false;
  });
  // Credit packs: give the credits (once, by order id). Runs again on a repeat call, so a crash between "paid" and "credited" heals itself.
  await fulfillCreditOrder(deps.db, args.tenantId, args.orderId);
  // Every paid order gets an invoice number (once; a repeat call finds the same one).
  await issueInvoice(deps.db, args.tenantId, args.orderId);
  if (alreadyPaid) return { alreadyPaid: true, emailSent: false };

  await writeAudit(deps.db, args.tenantId, { actorId: args.actorId, action: "order.mark_paid", target: args.orderId });
  await emitEvent(deps.db, args.tenantId, "order.paid", { orderId: args.orderId }, deps.secretsKey);

  // Tell GoHighLevel about the sale (only for people with a confirmed opt-in; never throws).
  const [buyer] = await deps.db
    .select({ email: user.email, name: user.name, total: orders.total, currency: orders.currency, kind: orders.kind, credits: orders.credits })
    .from(orders)
    .innerJoin(user, eq(user.id, orders.userId))
    .where(and(eq(orders.id, args.orderId), eq(orders.tenantId, args.tenantId)))
    .limit(1);
  if (buyer) {
    await pushGhlEvent(deps.db, {
      tenantId: args.tenantId, moduleKey: "backscreen", email: buyer.email, name: buyer.name, key: deps.secretsKey,
      event: { kind: "purchase", amountMinor: buyer.total, currency: buyer.currency, label: buyer.kind === "credits" ? `${buyer.credits} credits` : "Backdrop" },
    });
  }

  let emailSent = false;
  const [row] = await deps.db
    .select({ email: user.email, projectId: bsProjects.id, brandName: bsProjects.brandName })
    .from(bsProjects)
    .innerJoin(user, eq(user.id, bsProjects.userId))
    .where(and(eq(bsProjects.orderId, args.orderId), eq(bsProjects.tenantId, args.tenantId)))
    .limit(1);
  let mailer = deps.mailer;
  try {
    if (deps.getMailer) mailer = await deps.getMailer(args.tenantId);
  } catch (e) {
    console.error("mailer lookup failed", e);
  }
  if (row && mailer) {
    try {
      await mailer.send(composeDeliveryEmail({ to: row.email, brandName: row.brandName, projectUrl: `${deps.baseUrl}/app/backscreen/${row.projectId}`, template: await loadTemplate(deps.db, args.tenantId, "delivery", deps.secretsKey), general: await generalVars(deps.db, args.tenantId, { email: row.email, baseUrl: deps.baseUrl }) }));
      emailSent = true;
    } catch (e) {
      console.error("delivery email failed", e);
    }
  }
  return { alreadyPaid: false, emailSent };
};
