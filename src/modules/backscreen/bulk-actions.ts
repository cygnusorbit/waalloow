"use server";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "../../core/auth/request-context.ts";
import { writeAudit } from "../../core/audit/log.ts";
import { auditWho } from "../../core/auth/viewing.ts";
import { parseSecretsKey } from "../../core/crypto/secrets.ts";
import { hitRateLimit } from "../../core/ratelimit/limit.ts";
import { getStorage } from "../../core/storage/local.ts";
import { getUserPlan, limitFor } from "../../core/subscriptions/service.ts";
import { BulkInputError, parseBulkRows, rowLimit } from "./bulk-rules.ts";
import { makeBulkBackdrops, type BulkResult } from "./bulk.ts";

export type BulkState = { error?: string; results?: BulkResult[] } | undefined;

/** Reads the pasted rows and makes a backdrop for each from the chosen library picture. At most 6 runs an hour per person. */
export async function createBulkBackdropsAction(_prev: BulkState, form: FormData): Promise<BulkState> {
  const s = await requireCustomer();
  const max = rowLimit(limitFor(await getUserPlan(s.db, s.tenant.id, s.session.user.id), "bs.bulk_rows", 0));
  if (max === 0) return { error: "Your plan does not include bulk generation. See plans for more." };
  if ((await hitRateLimit(s.db, s.tenant.id, `bulk:u:${s.session.user.id}`, 6, 3_600_000)).limited) return { error: "Too many runs. Please try again later." };
  try {
    const rows = parseBulkRows(String(form.get("rows") ?? ""), max);
    const results = await makeBulkBackdrops(s.db, getStorage(), parseSecretsKey(process.env.SECRETS_KEY), { tenantId: s.tenant.id, userId: s.session.user.id, backdropId: String(form.get("backdropId") ?? ""), rows });
    await writeAudit(s.db, s.tenant.id, { ...auditWho(s.session), action: "backdrop.bulk", target: String(form.get("backdropId") ?? ""), detail: { rows: rows.length, made: results.filter((r) => r.projectId).length } });
    revalidatePath("/app/backscreen");
    return { results };
  } catch (e) {
    if (e instanceof BulkInputError || (e instanceof Error && e.message.startsWith("That backdrop"))) return { error: e.message };
    throw e;
  }
}
