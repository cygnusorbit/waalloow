"use server";
import { redirect } from "next/navigation";
import { requireStaff } from "../auth/require-staff.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { createPage, getPage, savePage } from "./service.ts";

export type PageFormState = { error?: string } | undefined;

export async function createPageAction(_p: PageFormState, form: FormData): Promise<PageFormState> {
  const session = await requireStaff("content");
  const { tenant } = await getRequestTenant();
  let id: string;
  try {
    id = await createPage(getDb(), tenant.id, { title: String(form.get("title") ?? ""), slug: String(form.get("slug") ?? ""), template: String(form.get("template") ?? "blank") });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create the page." };
  }
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "page.create", target: id });
  redirect(`/admin/pages/${id}`);
}

export async function savePageAction(id: string, data: unknown, published: boolean): Promise<{ ok: boolean; error?: string }> {
  const session = await requireStaff("content");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  if (!(await getPage(db, tenant.id, id))) return { ok: false, error: "Page not found." };
  try {
    await savePage(db, tenant.id, id, data, published);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: published ? "page.publish" : "page.save", target: id });
  return { ok: true };
}
