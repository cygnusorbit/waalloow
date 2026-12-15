import { getRequestTenant } from "../auth/request-context.ts";
import { getDb } from "../db/client.ts";
import { resolveRedirect } from "./redirects.ts";

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** A route handler cannot render the styled 404 page, so this answers a plain page with the same words and a link home. */
export const NOT_FOUND_HTML =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found</title>' +
  '<style>body{margin:0;font-family:system-ui,sans-serif;color:#171717;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center}main{max-width:36rem;padding:1.5rem}p.code{font-size:.875rem;color:#737373}h1{font-size:1.875rem;margin:.5rem 0}a{color:inherit}</style></head>' +
  '<body><main><p class="code">404</p><h1>We could not find that page</h1><p>The address may have changed, or the page may have been removed.</p><p><a href="/">Go to the home page</a></p></main></body></html>';

/**
 * For an address no other page owns: if the Master set a redirect for it, answer with a real 301 or 302,
 * otherwise answer 404. Reached through the fallback rewrite in next.config.ts.
 */
export const redirectOrNotFound = async (parts: string[]): Promise<Response> => {
  const { tenant } = await getRequestTenant();
  const hit = await resolveRedirect(getDb(), tenant.id, `/${parts.map(decode).join("/")}`);
  if (!hit) return new Response(NOT_FOUND_HTML, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
  return new Response(null, { status: hit.status, headers: { Location: hit.to } });
};
