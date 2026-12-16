"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { ModerationError, saveBlockedWords } from "./moderation.ts";

export type ModerationFormState = { error?: string; saved?: boolean } | undefined;

/** Master saves the blocked words and phrases (one per line). Audit-logged with the number of entries only. */
export async function saveBlockedWordsAction(_p: ModerationFormState, form: FormData): Promise<ModerationFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const r = await saveBlockedWords(db, tenant.id, String(form.get("words") ?? ""), parseSecretsKey(process.env.SECRETS_KEY));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "moderation.words.save", target: "blocked-words", detail: r });
  } catch (e) {
    if (e instanceof ModerationError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/moderation");
  return { saved: true };
}
