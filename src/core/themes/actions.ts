"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "../auth/require-staff.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { saveThemeChoice } from "./service.ts";

export type ThemeState = { error?: string; saved?: boolean } | undefined;

export async function saveThemeAction(_p: ThemeState, form: FormData): Promise<ThemeState> {
  const session = await requireStaff("admin.themes");
  const { tenant } = await getRequestTenant();
  const useCustom = form.get("useCustom") === "on";
  try {
    await saveThemeChoice(getDb(), tenant.id, { key: String(form.get("theme") ?? ""), accent: useCustom ? String(form.get("accent") ?? "") : undefined });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "theme.save", target: String(form.get("theme") ?? "") });
  revalidatePath("/", "layout");
  return { saved: true };
}
