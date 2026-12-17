"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { createMailingList, deleteMailingList, MailingListError, moveOptinsToList, setDefaultMailingList, setOptinLists, updateMailingList } from "./mailing-lists.ts";

export type ListFormState = { error?: string; saved?: boolean } | undefined;

/** The Master adds a mailing list from the popup on the Subscribers page. Logged. */
export async function createMailingListAction(_prev: ListFormState, form: FormData): Promise<ListFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    const id = await createMailingList(db, tenant.id, { name: form.get("name"), description: form.get("description") });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "mailing-list.create", target: id });
  } catch (e) {
    if (e instanceof MailingListError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/optins");
  return { saved: true };
}

/** The Master changes a list's name and description. Logged. */
export async function updateMailingListAction(listId: string, _prev: ListFormState, form: FormData): Promise<ListFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await updateMailingList(db, tenant.id, listId, { name: form.get("name"), description: form.get("description") });
  } catch (e) {
    if (e instanceof MailingListError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "mailing-list.update", target: listId });
  revalidatePath("/admin/optins");
  return { saved: true };
}

/** The Master chooses the default list: where forms with no "Mailing list" setting send people. Logged. */
export async function setDefaultMailingListAction(listId: string): Promise<{ error?: string } | undefined> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await setDefaultMailingList(db, tenant.id, listId);
  } catch (e) {
    if (e instanceof MailingListError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "mailing-list.default", target: listId });
  revalidatePath("/admin/optins");
  return undefined;
}

/** The Master deletes a list; its subscribers stay. Gives back the reason when it is refused. Logged. */
export async function deleteMailingListAction(listId: string): Promise<{ error?: string } | undefined> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await deleteMailingList(db, tenant.id, listId);
  } catch (e) {
    if (e instanceof MailingListError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "mailing-list.delete", target: listId });
  revalidatePath("/admin/optins");
  return undefined;
}

/** The Master moves the ticked subscribers onto one list (they leave their other lists). Logged once with the count. */
export async function moveOptinsToListAction(optinIds: string[], listId: string): Promise<{ error?: string; moved?: number }> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  let moved: number;
  try {
    moved = await moveOptinsToList(db, tenant.id, optinIds, listId);
  } catch (e) {
    if (e instanceof MailingListError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "optin.move-list", target: listId, detail: { count: moved } });
  revalidatePath("/admin/optins");
  return { moved };
}

/** The Master sets which mailing lists one subscriber is on. Logged with the number of lists. */
export async function setOptinListsAction(optinId: string, _prev: ListFormState, form: FormData): Promise<ListFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const lists = form.getAll("list").map(String).filter(Boolean);
  try {
    await setOptinLists(db, tenant.id, optinId, lists);
  } catch (e) {
    if (e instanceof MailingListError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "optin.lists", target: optinId, detail: { lists: lists.length } });
  revalidatePath("/admin/optins");
  return { saved: true };
}
