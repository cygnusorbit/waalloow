import { eq } from "drizzle-orm";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { sitePages } from "@/core/db/schema";
import { scoped } from "@/core/db/scoped";
import { isShellSlug } from "@/core/pages/shell-pages";
import { getSeo, sitemapXml } from "@/core/site/seo";

const PUBLIC_PATHS = ["/", "/pricing", "/free-backgrounds", "/privacy", "/terms", "/cookies", "/generated-content-terms"];

export async function GET() {
  const { tenant, origin } = await getRequestTenant();
  const db = getDb();
  if (!(await getSeo(db, tenant.id)).indexing) return new Response("Not found", { status: 404 });
  const pages = await scoped(db, { tenantId: tenant.id }).select(sitePages, eq(sitePages.published, true));
  return new Response(sitemapXml(origin, [...new Set([...PUBLIC_PATHS, ...pages.filter((p) => p.slug !== "home" && !isShellSlug(p.slug)).map((p) => `/${p.slug}`)])]), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
