import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getBrandFlags, isBrandKind } from "@/core/site/brand";
import { getStorage } from "@/core/storage/local";

/** The logo or favicon the Master uploaded. Public on purpose; the type comes from what was checked at upload. */
export async function GET(_req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  if (!isBrandKind(kind)) return new Response("Not found", { status: 404 });
  const { tenant } = await getRequestTenant();
  const type = (await getBrandFlags(getDb(), tenant.id))[kind];
  const bytes = type ? await getStorage().get(tenant.id, `branding/${kind}`) : null;
  if (!type || !bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
