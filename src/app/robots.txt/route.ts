import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getSeo, robotsTxt } from "@/core/site/seo";

export async function GET() {
  const { tenant, origin } = await getRequestTenant();
  return new Response(robotsTxt(origin, (await getSeo(getDb(), tenant.id)).indexing), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
