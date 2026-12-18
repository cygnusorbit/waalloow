import { requireCustomer } from "@/core/auth/request-context";
import { openLibraryItem } from "@/core/workspaces/library";
import { buildDeps } from "@/modules/backscreen/deps";
import { BackscreenError, readFile } from "@/modules/backscreen/service";

/** The free sample of a shared backdrop, for anyone who belongs to the workspace it was shared in. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { session, tenant, origin, db } = await requireCustomer();
  const item = await openLibraryItem(db, tenant.id, session.user.id, id);
  if (!item) return new Response("Not found", { status: 404 });
  try {
    const f = await readFile(buildDeps(origin), { tenantId: tenant.id, userId: item.sharedBy, projectId: item.projectId, kind: "sample", mirror: false });
    return new Response(new Uint8Array(f.data), { headers: { "Content-Type": f.contentType, "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof BackscreenError) return new Response("Not found", { status: 404 });
    throw e;
  }
}
