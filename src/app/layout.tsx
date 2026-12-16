import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { getBrandFlags } from "@/core/site/brand";
import { getSeo } from "@/core/site/seo";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** The font of the admin and customer shell. Bundled here (SIL Open Font License 1.1), so no font is fetched while the site runs. */
const publicSans = localFont({
  src: "./fonts/PublicSans-Variable-latin.woff2",
  variable: "--font-public-sans",
  weight: "100 900",
  display: "swap",
});

/** Title, description, share image, favicon and the "do not list" rule come from SEO and redirects and General settings. */
export async function generateMetadata(): Promise<Metadata> {
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const [seo, general, brand] = await Promise.all([getSeo(db, tenant.id), getGeneralSettings(db, tenant.id), getBrandFlags(db, tenant.id)]);
  const name = seo.title || general.businessName || tenant.name;
  return {
    title: { default: name, template: `%s | ${name}` },
    description: seo.description || undefined,
    robots: seo.indexing ? undefined : { index: false, follow: false },
    openGraph: { title: name, description: seo.description || undefined, siteName: name, images: seo.imageUrl ? [seo.imageUrl] : undefined },
    icons: brand.favicon ? { icon: `/brand/favicon?v=${encodeURIComponent(brand.favicon)}` } : undefined,
  };
}

/**
 * The title, favicon and "do not list" rule are read for the tenant of each request, so every page is
 * rendered per request. This marker says so to Next, which otherwise refuses to prerender static pages.
 */
async function RequestScoped() {
  await connection();
  return null;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${publicSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense>
          <RequestScoped />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
