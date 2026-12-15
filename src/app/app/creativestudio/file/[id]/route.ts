import { buildDeps } from "@/modules/creativestudio/deps";
import { requireStudio } from "@/modules/creativestudio/guard";
import { readAssetFile, StudioError } from "@/modules/creativestudio/service";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = await requireStudio();
  try {
    const { asset, data } = await readAssetFile(buildDeps(), s.tenant.id, s.workspaceIds, id);
    const download = new URL(req.url).searchParams.get("download") === "1";
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": asset.mime,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        // The picture is shown in an <img>; if someone opens an SVG on its own, scripts stay off.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${asset.name.replace(/[^A-Za-z0-9._ -]/g, "-")}"`,
      },
    });
  } catch (e) {
    if (e instanceof StudioError) return new Response(e.message, { status: 404 });
    throw e;
  }
}
