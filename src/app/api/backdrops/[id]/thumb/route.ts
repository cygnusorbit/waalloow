import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { getStorage } from "@/core/storage/local";
import { getBackdrop, readBackdropThumb } from "@/modules/backscreen/library";

/**
 * The small preview of a backdrop. Public on purpose: the popup on the home page shows the previews to visitors.
 * A backdrop that is switched off is not served, and the id must be one of this site's own backdrops.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const { tenant } = await getRequestTenant();
  const backdrop = await getBackdrop(getDb(), tenant.id, id);
  const bytes = backdrop?.enabled ? await readBackdropThumb(getStorage(), tenant.id, id) : null;
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
