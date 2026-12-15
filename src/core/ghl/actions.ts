"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { parseSecretsKey } from "../crypto/secrets.ts";
import { getDb } from "../db/client.ts";
import { testConnection } from "./client.ts";
import { getGlobalGhl, getModuleOverride, saveGlobalGhl, saveModuleOverride } from "./config.ts";

export type GhlState = { error?: string; saved?: boolean; test?: { ok: boolean; message: string } } | undefined;

const httpsOrEmpty = (v: string): string | null => {
  const t = v.trim();
  if (!t) return "";
  return /^https:\/\//i.test(t) ? t : null;
};
const tagsOf = (v: string) => v.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20);

/** scope "global" saves the tenant-wide settings; any other value is a module key whose override is saved. */
export async function saveGhlAction(scope: string, _p: GhlState, form: FormData): Promise<GhlState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const key = parseSecretsKey(process.env.SECRETS_KEY);
  const db = getDb();
  const redirectUrl = httpsOrEmpty(String(form.get("redirectUrl") ?? ""));
  if (redirectUrl === null) return { error: "The funnel link must start with https://" };
  const token = String(form.get("token") ?? "").trim();
  const locationId = String(form.get("locationId") ?? "").trim();
  const tags = tagsOf(String(form.get("tags") ?? ""));
  const enabled = form.get("enabled") === "on";
  const id = (name: string) => String(form.get(name) ?? "").trim().slice(0, 100);
  const extra = { pipelineId: id("pipelineId"), signupStageId: id("signupStageId"), purchaseStageId: id("purchaseStageId"), fieldPlan: id("fieldPlan"), fieldCredits: id("fieldCredits") };

  if (scope === "global") {
    const cur = await getGlobalGhl(db, tenant.id, key);
    const next = { enabled, token: token || cur.token, locationId, tags, redirectUrl, ...extra };
    if (enabled && (!next.token || !next.locationId)) return { error: "Add a token and a location ID before switching it on." };
    await saveGlobalGhl(db, tenant.id, next, key);
    if (form.get("test") === "1") {
      const test = await testConnection(next);
      await writeAudit(db, tenant.id, { actorId: session.user.id, action: "ghl.save", target: "global" });
      revalidatePath("/admin/ghl");
      return { saved: true, test };
    }
  } else {
    const cur = await getModuleOverride(db, tenant.id, scope, key);
    await saveModuleOverride(db, tenant.id, scope, { useGlobal: form.get("useGlobal") === "on", enabled, token: token || cur?.token || "", locationId, tags, redirectUrl, ...extra }, key);
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "ghl.save", target: scope });
  revalidatePath("/admin/ghl");
  return { saved: true };
}
