import { timingSafeEqual } from "node:crypto";
import { parseSecretsKey } from "@/core/crypto/secrets";
import { getDb } from "@/core/db/client";
import { runJobs } from "@/core/jobs/jobs";
import { getStorage } from "@/core/storage/local";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * The address a Hostinger cron job calls every few minutes: curl -fsS -H "Authorization: Bearer $JOBS_RUN_TOKEN" https://your-site/api/jobs/run
 * With no JOBS_RUN_TOKEN set the route does not exist (404), so it can never run open.
 */
async function handle(req: Request) {
  const token = process.env.JOBS_RUN_TOKEN;
  if (!token || token.length < 16) return new Response("Not found", { status: 404 });
  const given = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!same(given, token)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const summary = await runJobs(getDb(), parseSecretsKey(process.env.SECRETS_KEY), { storage: getStorage() });
  return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
}
export const GET = handle;
export const POST = handle;
