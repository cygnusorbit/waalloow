"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff, requireStaffAs } from "../auth/require-staff.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { customCodeOf } from "./custom-code.ts";
import { createPage, deletePage, getPage, savePage, setPageSlug } from "./service.ts";

export type PageFormState = { error?: string } | undefined;

export async function createPageAction(_p: PageFormState, form: FormData): Promise<PageFormState> {
  const session = await requireStaff("admin.pages");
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
  const { session, master } = await requireStaffAs("admin.pages", "manage");
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const existing = await getPage(db, tenant.id, id);
  if (!existing) return { ok: false, error: "Page not found." };
  // Custom code runs raw HTML and JavaScript for every visitor, so only the Master may add or change it.
  const codeChanged = customCodeOf(data) !== customCodeOf(existing.data);
  if (codeChanged && !master) return { ok: false, error: "Only the Master can add or change Custom code." };
  try {
    await savePage(db, tenant.id, id, data, published);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save." };
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: published ? "page.publish" : "page.save", target: id });
  if (codeChanged) await writeAudit(db, tenant.id, { actorId: session.user.id, action: "page.custom_code", target: id });
  return { ok: true };
}

/** Changes the address of a page. A blank address is made from the title. */
export async function renamePageAddressAction(id: string, address: string): Promise<{ ok: boolean; slug?: string; error?: string }> {
  const session = await requireStaff("admin.pages");
  const { tenant } = await getRequestTenant();
  let slug: string;
  try {
    slug = await setPageSlug(getDb(), tenant.id, id, address);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not change the address." };
  }
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "page.address", target: id });
  revalidatePath("/admin/pages");
  revalidatePath("/p/[slug]", "page");
  return { ok: true, slug };
}

/** Deletes a page. The audit log keeps who did it. */
export async function deletePageAction(id: string): Promise<{ error?: string } | undefined> {
  const session = await requireStaff("admin.pages");
  const { tenant } = await getRequestTenant();
  try {
    await deletePage(getDb(), tenant.id, id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not delete the page." };
  }
  await writeAudit(getDb(), tenant.id, { actorId: session.user.id, action: "page.delete", target: id });
  revalidatePath("/admin/pages");
  return undefined;
}
