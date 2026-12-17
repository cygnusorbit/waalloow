import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { PublishedPage } from "@/components/published-page";
import { getPublishedBySlug } from "@/core/pages/service";
import { isShellSlug } from "@/core/pages/shell-pages";

/** The browser tab shows the page title (the layout adds the site name). A page with no published copy gets the 404 title. */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { tenant } = await getRequestTenant();
  const page = await getPublishedBySlug(getDb(), tenant.id, slug);
  return page && !isShellSlug(slug) ? { title: page.title } : {};
}

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { tenant } = await getRequestTenant();
  const page = await getPublishedBySlug(getDb(), tenant.id, slug);
  // The header and footer pages are never shown at their own address.
  if (!page || isShellSlug(slug)) notFound();
  return <PublishedPage data={page.data} tenant={tenant} />;
}

export default function PublicPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <Body params={params} />
    </Suspense>
  );
}
