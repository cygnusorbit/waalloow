"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "../auth/require-staff.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { saveNotice } from "./notice.ts";

export type NoticeState = { error?: string; saved?: boolean } | undefined;

export async function saveNoticeAction(_p: NoticeState, form: FormData): Promise<NoticeState> {
  const session = await requireStaff("admin.notice");
  const { tenant } = await getRequestTenant();
  try {
    await saveNotice(getDb(), tenant.id, {
      enabled: form.get("enabled") === "on",
      text: String(form.get("text") ?? ""),
      linkLabel: String(form.get("linkLabel") ?? ""),
      href: String(form.get("href") ?? ""),
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "notice.save" });
  revalidatePath("/", "layout");
  return { saved: true };
}
