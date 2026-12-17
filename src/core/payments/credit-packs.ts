import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { getTenantConfig, setTenantConfig } from "../config/tenant-config.ts";
import { checkCoupon, CouponError, redeemCoupon } from "../billing/coupons.ts";
import { orders, payments, user } from "../db/schema.ts";
import { toMinorUnits, fromMinorUnits } from "../plans/price.ts";
import { absoluteTarget, funnelTarget } from "../engage/funnel.ts";
import { addCredits } from "./ledger.ts";
import { computeTotals, type TaxMode } from "./money.ts";
import type { PaymentGateway } from "./types.ts";

type Db = MySql2Database<Record<string, unknown>>;

export type CreditBundle = { id: string; name: string; credits: number; amount: number };
export type CreditSettings = { currency: string; bundles: CreditBundle[]; taxRateBp: number; taxMode: TaxMode; manualInstructions: string };

/** Starting values only. The Master edits them in /admin/credits. */
export const DEFAULT_CREDIT_SETTINGS: CreditSettings = {
  currency: "USD",
  bundles: [
    { id: "starter", name: "Starter", credits: 10, amount: 499 },
    { id: "creator", name: "Creator", credits: 30, amount: 1299 },
    { id: "studio", name: "Studio", credits: 100, amount: 3499 },
  ],
  taxRateBp: 0,
  taxMode: "exclusive",
  manualInstructions: "Pay by bank transfer and quote the reference below. Your credits are added once the payment is confirmed.",
};

export type PurchaseDeps = {
  db: Db;
  secretsKey: Buffer;
  baseUrl: string;
  onlineGateway?: (tenantId: string) => Promise<{ gateway: PaymentGateway; config: Record<string, unknown> } | null>;
};

export class CreditPackError extends Error {}

export const getCreditSettings = async (db: Db, tenantId: string, key: Buffer): Promise<CreditSettings> => {
  const stored = await getTenantConfig<Partial<CreditSettings>>(db, tenantId, "credits", key);
  return { ...DEFAULT_CREDIT_SETTINGS, ...stored, bundles: stored?.bundles?.length ? stored.bundles : DEFAULT_CREDIT_SETTINGS.bundles };
};

/** One bundle per line: "Name, credits, price", for example "Starter, 10, 4.99". */
export const parseBundles = (text: string, currency: string): CreditBundle[] => {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new CreditPackError("Add at least one bundle.");
  if (lines.length > 8) throw new CreditPackError("At most 8 bundles.");
  const seen = new Set<string>();
  return lines.map((line, i) => {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length !== 3) throw new CreditPackError(`Line ${i + 1}: use "Name, credits, price".`);
    const [name, creditsText, priceText] = parts as [string, string, string];
    if (!name || name.length > 40) throw new CreditPackError(`Line ${i + 1}: the name must be 1 to 40 characters.`);
    if (!/^\d{1,6}$/.test(creditsText) || Number(creditsText) < 1) throw new CreditPackError(`Line ${i + 1}: credits must be a whole number.`);
    let amount: number;
    try {
      amount = toMinorUnits(priceText, currency);
    } catch (e) {
      throw new CreditPackError(`Line ${i + 1}: ${(e as Error).message}`);
    }
    if (amount < 1) throw new CreditPackError(`Line ${i + 1}: the price must be more than zero.`);
    let id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `pack-${i + 1}`;
    while (seen.has(id)) id += "-x";
    seen.add(id);
    return { id, name, credits: Number(creditsText), amount };
  });
};

export type PackInput = { name: string; credits: string; price: string };
export const MAX_PACKS = 8;

/** One pack from its three form fields. Throws a plain sentence. */
export const parsePack = (input: PackInput, currency: string): Omit<CreditBundle, "id"> => {
  const name = input.name.trim();
  if (!name || name.length > 40) throw new CreditPackError("The name must be 1 to 40 characters.");
  const credits = input.credits.trim();
  if (!/^\d{1,6}$/.test(credits) || Number(credits) < 1) throw new CreditPackError("Credits must be a whole number, 1 or more.");
  let amount: number;
  try {
    amount = toMinorUnits(input.price.trim(), currency);
  } catch (e) {
    throw new CreditPackError((e as Error).message);
  }
  if (amount < 1) throw new CreditPackError("The price must be more than zero.");
  return { name, credits: Number(credits), amount };
};

const noPack = () => new CreditPackError("That credit pack is gone. Reload the page and try again.");

export const addPack = (bundles: CreditBundle[], input: PackInput, currency: string): CreditBundle[] => {
  if (bundles.length >= MAX_PACKS) throw new CreditPackError(`At most ${MAX_PACKS} credit packs.`);
  const pack = parsePack(input, currency);
  const taken = new Set(bundles.map((b) => b.id));
  let id = pack.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `pack-${bundles.length + 1}`;
  while (taken.has(id)) id += "-x";
  return [...bundles, { id, ...pack }];
};

export const changePack = (bundles: CreditBundle[], id: string, input: PackInput, currency: string): CreditBundle[] => {
  if (!bundles.some((b) => b.id === id)) throw noPack();
  const pack = parsePack(input, currency);
  return bundles.map((b) => (b.id === id ? { ...b, ...pack } : b));
};

export const removePack = (bundles: CreditBundle[], id: string): CreditBundle[] => {
  if (!bundles.some((b) => b.id === id)) throw noPack();
  if (bundles.length <= 1) throw new CreditPackError("Keep at least one credit pack.");
  return bundles.filter((b) => b.id !== id);
};

export const reorderPacks = (bundles: CreditBundle[], ids: string[]): CreditBundle[] => {
  if (ids.length !== bundles.length || new Set(ids).size !== ids.length || ids.some((i) => !bundles.some((b) => b.id === i))) throw new CreditPackError("The pack list changed. Reload the page and try again.");
  return ids.map((id) => bundles.find((b) => b.id === id)!);
};

export const bundlesToText = (bundles: CreditBundle[], currency: string): string => bundles.map((b) => `${b.name}, ${b.credits}, ${fromMinorUnits(b.amount, currency)}`).join("\n");

export const saveCreditSettings = async (db: Db, tenantId: string, key: Buffer, input: { currency: string; bundlesText: string; manualInstructions?: string }) => {
  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new CreditPackError("Currency is a 3-letter code such as USD.");
  const current = await getCreditSettings(db, tenantId, key);
  await setTenantConfig(db, tenantId, "credits", { ...current, currency, bundles: parseBundles(input.bundlesText, currency), manualInstructions: (input.manualInstructions ?? current.manualInstructions).slice(0, 1000) }, key);
};

const MAX_PENDING = 5;

export type CreditPurchase = { orderId: string; total: number; currency: string; instructions: string; redirectUrl?: string };

/** Creates a pending credit-pack order. Pays online when the tenant has a gateway on, otherwise by manual payment. */
export const startCreditPurchase = async (deps: PurchaseDeps, args: { tenantId: string; userId: string; bundleId: string; couponCode?: string }): Promise<CreditPurchase> => {
  const settings = await getCreditSettings(deps.db, args.tenantId, deps.secretsKey);
  const bundle = settings.bundles.find((b) => b.id === args.bundleId);
  if (!bundle) throw new CreditPackError("That credit pack is not available.");
  const [pending] = await deps.db
    .select({ n: count() })
    .from(orders)
    .where(and(eq(orders.tenantId, args.tenantId), eq(orders.userId, args.userId), eq(orders.kind, "credits"), eq(orders.status, "pending")));
  if (Number(pending?.n ?? 0) >= MAX_PENDING) throw new CreditPackError("You have several unpaid credit orders. Please finish or wait for those first.");

  let discount = 0;
  let coupon: { id: string; code: string } | null = null;
  if (args.couponCode?.trim()) {
    const checked = await checkCoupon(deps.db, args.tenantId, args.couponCode, settings.currency, bundle.amount);
    if (bundle.amount - checked.discount < 1) throw new CouponError("That coupon would make the price zero. Please use a smaller coupon.");
    discount = checked.discount;
    coupon = { id: checked.coupon.id, code: checked.coupon.code };
  }
  const totals = computeTotals(bundle.amount - discount, settings.taxRateBp, settings.taxMode);
  const online = (await deps.onlineGateway?.(args.tenantId)) ?? null;
  const provider = online ? online.gateway.provider : "manual";
  const orderId = randomUUID();
  await deps.db.transaction(async (tx) => {
    // Use the coupon inside the same transaction as the order: no order without a use, and no use without an order.
    if (coupon && !(await redeemCoupon(tx as unknown as Db, args.tenantId, coupon.id))) throw new CouponError("That coupon has been used up.");
    await tx.insert(orders).values({
      id: orderId,
      tenantId: args.tenantId,
      userId: args.userId,
      status: "pending",
      kind: "credits",
      couponCode: coupon?.code ?? null,
      discount,
      credits: bundle.credits,
      currency: settings.currency,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      taxMode: settings.taxMode,
      idempotencyKey: `credits:${orderId}`,
    });
    await tx.insert(payments).values({
      id: randomUUID(),
      tenantId: args.tenantId,
      orderId,
      provider,
      providerRef: `${provider}:${orderId}`,
      method: online ? "card" : "bank_transfer",
      status: "pending",
      amount: totals.total,
      currency: settings.currency,
    });
  });

  const result: CreditPurchase = { orderId, total: totals.total, currency: settings.currency, instructions: `${settings.manualInstructions}\nReference: ${orderId}` };
  if (online) {
    const [buyer] = await deps.db.select({ email: user.email }).from(user).where(eq(user.id, args.userId)).limit(1);
    const back = `${deps.baseUrl}/app/credits`;
    const funnelPurchase = await funnelTarget(deps.db, args.tenantId, "afterPurchase");
    const checkout = await online.gateway.createCheckout(
      { tenantId: args.tenantId, orderId, amount: totals.total, currency: settings.currency, customerEmail: buyer?.email ?? "", description: `${bundle.credits} credits (${bundle.name})`, successUrl: funnelPurchase ? absoluteTarget(funnelPurchase, deps.baseUrl) : `${back}?paid=1`, cancelUrl: back },
      online.config,
    );
    if (checkout.kind === "redirect") result.redirectUrl = checkout.url;
  }
  return result;
};

/**
 * Adds the credits for a paid credit-pack order. Safe to call any number of times: the ledger key is the order id,
 * so credits are given once. Does nothing for other kinds of order or for unpaid orders.
 */
export const fulfillCreditOrder = async (db: Db, tenantId: string, orderId: string): Promise<{ granted: boolean }> => {
  const [o] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.tenantId, tenantId))).limit(1);
  if (!o || o.kind !== "credits" || o.status !== "paid" || !o.credits) return { granted: false };
  const r = await addCredits(db, { tenantId, userId: o.userId, amount: o.credits, reason: "credit_pack", refType: "order", refId: o.id, idempotencyKey: `order:${o.id}` });
  return { granted: r.applied };
};
