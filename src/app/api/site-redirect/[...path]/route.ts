import { redirectOrNotFound } from "@/core/site/redirect-response";

/**
 * Reached through the fallback rewrite in next.config.ts, which only runs for addresses no page owns.
 * It sends a visitor to the redirect the Master set, or answers a 404 page.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return redirectOrNotFound(path);
}
