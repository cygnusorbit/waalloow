import { getDb } from "@/core/db/client";
import { pingDatabase } from "@/core/ops/health";

/** For uptime monitors. Public, and says only whether the database answers. */
export async function GET() {
  const ok = await pingDatabase(getDb());
  return Response.json({ ok, db: ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
