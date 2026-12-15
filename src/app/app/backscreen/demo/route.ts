import { requireCustomer } from "@/core/auth/request-context";
import { AiBudgetError, metered, resolveImageProvider } from "@/core/ai/usage";
import { toExportJpeg } from "@/core/imaging/export";
import { buildDeps } from "@/modules/backscreen/deps";
import { STYLES, validateInput } from "@/modules/backscreen/service";

/**
 * Premade plain rooms (no logo) for the live preview and the free backgrounds. Made once per style by the
 * provider and kept in storage, so repeat visits never cost another AI call.
 */
export async function GET(req: Request) {
  const { origin, tenant } = await requireCustomer();
  const q = new URL(req.url).searchParams;
  const style = q.get("style") ?? "";
  if (!(STYLES as readonly string[]).includes(style)) return new Response("Unknown style", { status: 404 });
  const deps = buildDeps(origin);
  const key = `demo/${style}.png`;
  let png = await deps.storage.get(tenant.id, key);
  if (!png) {
    const input = validateInput({ brandName: "Demo", brandColor: "#4a6fa5", style });
    const provider = await resolveImageProvider(deps.db, tenant.id, deps.secretsKey, deps.provider);
    try {
      png = await metered(deps.db, { tenantId: tenant.id, module: "backscreen", action: "image", provider: provider.key, key: deps.secretsKey }, () => provider.generateBackdrop({ ...input, width: 1920, height: 1080 }));
    } catch (e) {
      if (e instanceof AiBudgetError) return new Response(e.message, { status: 503 });
      throw e;
    }
    await deps.storage.put(tenant.id, key, png);
  }
  if (q.get("download") === "1") {
    const jpg = await toExportJpeg(png);
    return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Content-Disposition": `attachment; filename="free-background-${style}.jpg"`, "Cache-Control": "private, no-store" } });
  }
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" } });
}
