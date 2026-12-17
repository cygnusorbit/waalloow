import { requireCustomer } from "@/core/auth/request-context";
import { buildDeps } from "@/modules/backscreen/deps";
import { BackscreenError, readFile } from "@/modules/backscreen/service";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const kind = q.get("kind") === "final" ? "final" : "sample";
  const mirror = q.get("mirror") === "1";
  const { session, tenant, origin } = await requireCustomer();
  try {
    const f = await readFile(buildDeps(origin), { tenantId: tenant.id, userId: session.user.id, projectId: id, kind, mirror });
    return new Response(new Uint8Array(f.data), {
      headers: {
        "Content-Type": f.contentType,
        "Cache-Control": "private, no-store",
        ...(kind === "final" ? { "Content-Disposition": `attachment; filename="${f.filename}"` } : q.get("download") === "1" ? { "Content-Disposition": `attachment; filename="${f.filename.replace(/\.jpg$/, "-sample.jpg")}"` } : {}),
      },
    });
  } catch (e) {
    if (e instanceof BackscreenError) return new Response(e.message, { status: e.code === "not_purchased" ? 402 : 404 });
    throw e;
  }
}
