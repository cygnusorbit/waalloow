import Link from "next/link";
import { Suspense } from "react";
import { SiteShell } from "@/components/site-shell";
import { buttonClass, FaqList, PageHeading, PricingCards } from "@/components/page-parts";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { loadSiteData } from "@/core/pages/site-data";
import { standardFaq } from "@/core/pages/site-data-shape";
import { PRICING_TEXT } from "@/core/pages/starter-text";

export const metadata = { title: "Pricing" };

/** The built-in pricing page. A published builder page with the address pricing replaces it; both use the same parts and words. */
async function Pricing() {
  const { tenant } = await getRequestTenant();
  const site = await loadSiteData(getDb(), tenant);
  return (
    <SiteShell>
      <PageHeading title={PRICING_TEXT.title} subtitle={PRICING_TEXT.subtitle} />
      <PricingCards data={site} freeButton={PRICING_TEXT.freeButton} paidButton={PRICING_TEXT.paidButton} showContact showPlans showCredits />
      <FaqList heading={PRICING_TEXT.faqHeading} items={standardFaq(site)} />
      <section className="bg-neutral-100 px-6 py-16 text-center">
        <h2 className="text-2xl font-semibold">{PRICING_TEXT.closingHeading}</h2>
        <Link href="/start" className={`${buttonClass} mt-6`}>{PRICING_TEXT.closingButton}</Link>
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
