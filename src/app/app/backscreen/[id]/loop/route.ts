import { requireCustomer } from "@/core/auth/request-context";
import { buildDeps } from "@/modules/backscreen/deps";
import { readLoop } from "@/modules/backscreen/loop";
import { BackscreenError } from "@/modules/backscreen/service";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { session, tenant, origin } = await requireCustomer();
  try {
    const f = await readLoop(buildDeps(origin), { tenantId: tenant.id, userId: session.user.id, projectId: id });
    return new Response(new Uint8Array(f.data), {
      headers: { "Content-Type": "video/mp4", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename="${f.filename}"` },
    });
  } catch (e) {
    if (e instanceof BackscreenError) return new Response(e.message, { status: e.code === "not_purchased" ? 402 : 404 });
    throw e;
  }
}
