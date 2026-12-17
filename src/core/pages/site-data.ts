import { eq } from "drizzle-orm";
import { parseSecretsKey } from "@/core/crypto/secrets";
import type { getDb } from "@/core/db/client";
import { plans } from "@/core/db/schema";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { listMailingLists } from "@/core/email/mailing-lists";
import { getOps } from "@/core/ops/ops";
import { pickBackdropPlan } from "@/core/plans/backdrop";
import { intervalPer } from "@/core/plans/interval";
import { formatPrice } from "@/core/plans/price";
import { getMoneyFormat } from "@/core/settings/money-format";
import { getGeneralSettings, getLegalSettings } from "@/core/settings/platform-settings";
import { getBrandFlags } from "@/core/site/brand";
import { getLegalPage } from "@/core/site/legal-pages";
import { LEGAL_KINDS, type LegalKind } from "@/core/site/legal-kinds";
import { getBackdropPrice } from "@/modules/backscreen/service";
import type { SiteData } from "./site-data-shape";

/** Everything the live-data page blocks and the built-in pricing page show, read once and formatted as text. */
export const loadSiteData = async (db: ReturnType<typeof getDb>, tenant: { id: string; name: string }, opts: { withMailingLists?: boolean } = {}): Promise<SiteData> => {
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const price = await getBackdropPrice(db, tenant.id, key);
  const credits = await getCreditSettings(db, tenant.id, key);
  const ops = await getOps(db, tenant.id, key);
  const fmt = await getMoneyFormat(db, tenant.id);
  const general = await getGeneralSettings(db, tenant.id);
  const active = await db.select().from(plans).where(eq(plans.status, "active"));
  const backdropPlan = pickBackdropPlan(active);
  const sold = active.filter((p) => p.key !== "free" && p.id !== backdropPlan?.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const who = { name: general.businessName || tenant.name, email: general.contactEmail };
  const legalEntries = await Promise.all(LEGAL_KINDS.map(async (k) => [k, (await getLegalPage(db, tenant.id, k, who)).text] as const));
  const brand = await getBrandFlags(db, tenant.id);
  const legalSettings = await getLegalSettings(db, tenant.id);
  return {
    siteName: who.name,
    consentText: legalSettings.consentText,
    privacyUrl: legalSettings.privacyUrl,
    termsUrl: legalSettings.termsUrl,
    logoSrc: brand.logo ? `/brand/logo?v=${encodeURIComponent(brand.logo)}` : "",
    freeTries: ops.freeTries,
    retentionDays: ops.retentionDays,
    contactEmail: general.contactEmail,
    backdropPrice: formatPrice(price.amount, price.currency, fmt),
    freePrice: formatPrice(0, price.currency, fmt),
    plans: sold.map((p) => ({ id: p.id, name: p.name, price: formatPrice(p.priceAmount, p.priceCurrency, fmt), per: intervalPer(p.billingInterval) })),
    credits: credits.bundles.map((b) => ({ id: b.id, name: b.name, credits: b.credits, price: formatPrice(b.amount, credits.currency, fmt) })),
    legal: Object.fromEntries(legalEntries) as Record<LegalKind, string>,
    mailingLists: opts.withMailingLists ? (await listMailingLists(db, tenant.id)).map((l) => ({ id: l.id, name: l.name })) : [],
  };
};
