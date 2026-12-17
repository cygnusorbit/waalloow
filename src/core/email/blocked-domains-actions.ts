"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { saveBlockedEmailDomains } from "./blocked-domains.ts";

export type BlockedDomainsFormState = { error?: string; saved?: boolean } | undefined;

/** The Master saves the blocked email domains (one per line). Audit-logged with the number of entries only. */
export async function saveBlockedEmailDomainsAction(_p: BlockedDomainsFormState, form: FormData): Promise<BlockedDomainsFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const r = await saveBlockedEmailDomains(db, tenant.id, String(form.get("domains") ?? ""), parseSecretsKey(process.env.SECRETS_KEY));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "email.blocked-domains.save", target: "blocked-email-domains", detail: r });
  } catch (e) {
    if (e instanceof Error && /domain/.test(e.message)) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/blocked-email-domains");
  return { saved: true };
}
