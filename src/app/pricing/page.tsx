import Link from "next/link";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { SiteShell } from "@/components/site-shell";
import { getRequestTenant } from "@/core/auth/request-context";
import { getTenantConfig } from "@/core/config/tenant-config";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { plans } from "@/core/db/schema";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { formatPrice } from "@/core/plans/price";
import { DEFAULT_SETTINGS } from "@/modules/backscreen/service";
import { getOps } from "@/core/ops/ops";

export const metadata = { title: "Pricing" };

const cta = "inline-block rounded-(--radius) bg-(--accent) px-4 py-2 text-sm font-medium text-(--accent-fg) hover:bg-(--accent-hover)";

async function Pricing() {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const stored = await getTenantConfig<{ price?: { amount: number; currency: string } }>(db, tenant.id, "backscreen", key);
  const price = { ...DEFAULT_SETTINGS.price, ...stored?.price };
  const credits = await getCreditSettings(db, tenant.id, key);
  const freeTries = (await getOps(db, tenant.id, key)).freeTries;
  const paidPlans = (await db.select().from(plans).where(eq(plans.status, "active"))).filter((p) => p.priceAmount > 0).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <SiteShell>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-center text-3xl font-semibold">Pricing</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-neutral-600">Start free. Pay once for a backdrop you love, or subscribe for more.</p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <article className="rounded-lg border border-neutral-200 bg-(--surface) p-6">
            <h2 className="text-lg font-semibold">Free</h2>
            <p className="mt-1 text-3xl font-semibold">{formatPrice(0, price.currency)}</p>
            <ul className="mt-4 space-y-2 text-sm text-neutral-700">
              <li>Up to {freeTries} watermarked samples a day</li>
              <li>Live camera preview</li>
              <li>Free plain backgrounds</li>
            </ul>
            <Link href="/start" className={`${cta} mt-6`}>Get a free sample</Link>
          </article>
          <article className="rounded-lg border-2 border-(--accent) bg-(--surface) p-6">
            <h2 className="text-lg font-semibold">One backdrop</h2>
            <p className="mt-1 text-3xl font-semibold">{formatPrice(price.amount, price.currency)}<span className="ml-1 text-sm font-normal text-neutral-500">once</span></p>
            <ul className="mt-4 space-y-2 text-sm text-neutral-700">
              <li>Clean 1920×1080 JPG, no watermark</li>
              <li>Normal and mirror-corrected files</li>
              <li>Setup guides for Zoom, Teams and Meet</li>
            </ul>
            <Link href="/start" className={`${cta} mt-6`}>Make my backdrop</Link>
          </article>
        </div>

        {paidPlans.length > 0 ? (
          <div className="mt-12">
            <h2 className="text-xl font-semibold">Subscriptions</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {paidPlans.map((p) => (
                <li key={p.id} className="rounded-lg border border-neutral-200 bg-(--surface) p-5">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-2xl font-semibold">{formatPrice(p.priceAmount, p.priceCurrency)}<span className="ml-1 text-sm font-normal text-neutral-500">per {p.billingInterval}</span></p>
                  <Link href="/signup" className={`${cta} mt-4`}>Choose {p.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-12">
          <h2 className="text-xl font-semibold">Credits for loop videos</h2>
          <p className="mt-1 text-sm text-neutral-600">Buy credits when you need them. They do not expire.</p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {credits.bundles.map((b) => (
              <li key={b.id} className="rounded-lg border border-neutral-200 bg-(--surface) p-5">
                <p className="font-medium">{b.name}</p>
                <p className="text-2xl font-semibold">{b.credits}<span className="ml-1 text-sm font-normal text-neutral-500">credits</span></p>
                <p className="text-sm text-neutral-600">{formatPrice(b.amount, credits.currency)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </SiteShell>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={null}>
      <Pricing />
    </Suspense>
  );
}
