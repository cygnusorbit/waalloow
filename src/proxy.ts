import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/core/db/client";
import { getPublishedBySlug } from "@/core/pages/service";
import { isPageAddress } from "@/core/pages/safe";
import { platformHosts } from "@/core/tenancy/platform-hosts";
import { resolveTenantByHost } from "@/core/tenancy/resolve";

/**
 * Builder pages open at /address. When a published page owns the address, show it (the page itself lives at the internal /p/address).
 * Every other address is left alone, so the app's own pages, the Master's redirects and the real 404 work as before.
 * "home" is the page at "/", so /home goes there.
 */
export async function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();
  const segment = request.nextUrl.pathname.slice(1);
  if (!isPageAddress(segment)) return NextResponse.next();
  if (segment === "home") return NextResponse.redirect(new URL("/", request.url), 308);
  try {
    const db = getDb();
    const tenant = await resolveTenantByHost(db, request.headers.get("host"), platformHosts());
    if (!tenant || !(await getPublishedBySlug(db, tenant.id, segment))) return NextResponse.next();
  } catch (e) {
    console.error(`[proxy] page lookup failed for /${segment}: ${e instanceof Error ? e.message : String(e)}`);
    return NextResponse.next();
  }
  const url = request.nextUrl.clone();
  url.pathname = `/p/${segment}`;
  return NextResponse.rewrite(url);
}

// One path segment only: /pricing, /my-page. Deeper paths and files never reach the page lookup.
export const config = { matcher: "/:segment" };
