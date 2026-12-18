import { headers } from "next/headers";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { hitRateLimit } from "@/core/ratelimit/limit";
import { buildDeps } from "@/modules/backscreen/deps";
import { BackscreenError, readFile } from "@/modules/backscreen/service";
import { openShareLink } from "@/modules/backscreen/share";

/** Public: serves only the watermarked free sample of one backdrop, and only while the link works. */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const { tenant, origin } = await getRequestTenant();
  const db = getDb();
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "local";
  const limit = await hitRateLimit(db, tenant.id, `share:${ip}`, 120, 60_000);
  if (limit.limited) return new Response("Too many requests. Try again in a minute.", { status: 429, headers: { "Retry-After": "60" } });
  const link = await openShareLink(db, tenant.id, token);
  if (!link) return new Response("This link is not valid.", { status: 404, headers: { "Cache-Control": "no-store" } });
  try {
    const f = await readFile(buildDeps(origin), { tenantId: tenant.id, userId: link.ownerId, projectId: link.projectId, kind: "sample" });
    return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.contentType, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
  } catch (e) {
    if (e instanceof BackscreenError) return new Response("This link is not valid.", { status: 404, headers: { "Cache-Control": "no-store" } });
    throw e;
  }
}
