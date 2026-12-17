import Link from "next/link";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { SiteShell } from "@/components/site-shell";
import { getRequestTenant } from "@/core/auth/request-context";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { plans } from "@/core/db/schema";
import { getCreditSettings } from "@/core/payments/credit-packs";
import { formatPrice } from "@/core/plans/price";
import { pickBackdropPlan } from "@/core/plans/backdrop";
import { intervalPer } from "@/core/plans/interval";
import { getBackdropPrice } from "@/modules/backscreen/service";
import { getOps } from "@/core/ops/ops";
import { getMoneyFormat } from "@/core/settings/money-format";

export const metadata = { title: "Pricing" };

const cta = "inline-block rounded-(--radius) bg-(--accent) px-4 py-2 text-sm font-medium text-(--accent-fg) hover:bg-(--accent-hover)";

async function Pricing() {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const price = await getBackdropPrice(db, tenant.id, key);
  const credits = await getCreditSettings(db, tenant.id, key);
  const freeTries = (await getOps(db, tenant.id, key)).freeTries;
  const fmt = await getMoneyFormat(db, tenant.id);
  const active = await db.select().from(plans).where(eq(plans.status, "active"));
  const backdropPlan = pickBackdropPlan(active);
  const sold = active.filter((p) => p.key !== "free" && p.id !== backdropPlan?.id).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <SiteShell>
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-center text-3xl font-semibold">Pricing</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-neutral-600">Start free. Pay once for a backdrop you love, or subscribe for more.</p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <article className="rounded-md bg-card p-6 shadow-card">
            <h2 className="text-lg font-semibold">Free</h2>
            <p className="mt-1 text-3xl font-semibold">{formatPrice(0, price.currency, fmt)}</p>
            <ul className="mt-4 space-y-2 text-sm text-neutral-700">
              <li>Up to {freeTries} watermarked samples a day</li>
              <li>Live camera preview</li>
              <li>Free plain backgrounds</li>
            </ul>
            <Link href="/start" className={`${cta} mt-6`}>Get a free sample</Link>
          </article>
          <article className="rounded-md bg-card p-6 shadow-card ring-2 ring-(--accent)">
            <h2 className="text-lg font-semibold">One backdrop</h2>
            <p className="mt-1 text-3xl font-semibold">{formatPrice(price.amount, price.currency, fmt)}<span className="ml-1 text-sm font-normal text-neutral-500">once</span></p>
            <ul className="mt-4 space-y-2 text-sm text-neutral-700">
              <li>Clean 1920×1080 JPG, no watermark</li>
              <li>Normal and mirror-corrected files</li>
              <li>Setup guides for Zoom, Teams and Meet</li>
            </ul>
            <Link href="/start" className={`${cta} mt-6`}>Make my backdrop</Link>
          </article>
        </div>

        {sold.length > 0 ? (
          <div className="mt-12">
            <h2 className="text-xl font-semibold">Plans</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sold.map((p) => (
                <li key={p.id} className="rounded-md bg-card p-5 shadow-card">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-2xl font-semibold">{formatPrice(p.priceAmount, p.priceCurrency, fmt)}<span className="ml-1 text-sm font-normal text-neutral-500">{intervalPer(p.billingInterval)}</span></p>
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
              <li key={b.id} className="rounded-md bg-card p-5 shadow-card">
                <p className="font-medium">{b.name}</p>
                <p className="text-2xl font-semibold">{b.credits}<span className="ml-1 text-sm font-normal text-neutral-500">credits</span></p>
                <p className="text-sm text-neutral-600">{formatPrice(b.amount, credits.currency, fmt)}</p>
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
