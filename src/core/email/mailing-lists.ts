import { randomUUID } from "node:crypto";
import { asc, eq, inArray, ne } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { emailOptins, mailingListMembers, mailingLists } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { cleanListInput, MailingListError } from "./mailing-list-input.ts";

type Db = MySql2Database<Record<string, unknown>>;

export const DEFAULT_LIST_NAME = "Main list";

const isDuplicate = (e: unknown) => {
  const x = e as { code?: string; cause?: { code?: string } };
  return x.code === "ER_DUP_ENTRY" || x.cause?.code === "ER_DUP_ENTRY";
};

const findDefault = async (db: Db, tenantId: string) =>
  (await scoped(db, { tenantId }).select(mailingLists, eq(mailingLists.isDefault, true)).limit(1))[0];

/** The tenant's default list, made on first use. Forms with no "Mailing list" setting, and people who joined before lists existed, are on it. */
export const ensureDefaultList = async (db: Db, tenantId: string): Promise<string> => {
  const found = await findDefault(db, tenantId);
  if (found) return found.id;
  const id = randomUUID();
  try {
    await scoped(db, { tenantId }).insert(mailingLists, { id, name: DEFAULT_LIST_NAME, description: "", isDefault: true });
    return id;
  } catch (e) {
    if (!isDuplicate(e)) throw e;
    const again = await findDefault(db, tenantId); // a parallel request made it
    if (again) return again.id;
    throw new MailingListError(`A mailing list named "${DEFAULT_LIST_NAME}" already exists but is not the default list.`);
  }
};

/** Every list of the tenant, the default one first, with how many subscribers are on it. */
export const listMailingLists = async (db: Db, tenantId: string) => {
  await ensureDefaultList(db, tenantId);
  const [lists, members] = await Promise.all([
    scoped(db, { tenantId }).select(mailingLists).orderBy(asc(mailingLists.createdAt)),
    scoped(db, { tenantId }).select(mailingListMembers),
  ]);
  const counts = new Map<string, number>();
  for (const m of members) counts.set(m.listId, (counts.get(m.listId) ?? 0) + 1);
  return lists
    .map((l) => ({ id: l.id, name: l.name, description: l.description, isDefault: l.isDefault, members: counts.get(l.id) ?? 0 }))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
};

export const createMailingList = async (db: Db, tenantId: string, raw: { name: unknown; description: unknown }): Promise<string> => {
  const input = cleanListInput(raw);
  await ensureDefaultList(db, tenantId);
  const id = randomUUID();
  try {
    await scoped(db, { tenantId }).insert(mailingLists, { id, name: input.name, description: input.description, isDefault: false });
  } catch (e) {
    if (isDuplicate(e)) throw new MailingListError("A mailing list with that name already exists.");
    throw e;
  }
  return id;
};

const validIds = async (db: Db, tenantId: string, requested: string[]): Promise<string[]> => {
  const ids = [...new Set(requested.map((s) => s.trim()).filter(Boolean))].slice(0, 50);
  if (ids.length === 0) return [];
  return (await scoped(db, { tenantId }).select(mailingLists, inArray(mailingLists.id, ids))).map((r) => r.id);
};

/** The lists a new opt-in joins: the requested ones that belong to this tenant, otherwise the default list. */
export const resolveListIds = async (db: Db, tenantId: string, requested: string[]): Promise<string[]> => {
  const valid = await validIds(db, tenantId, requested);
  return valid.length > 0 ? valid : [await ensureDefaultList(db, tenantId)];
};

export const addOptinToLists = async (db: Db, tenantId: string, optinId: string, listIds: string[]) => {
  for (const listId of listIds) {
    try {
      await scoped(db, { tenantId }).insert(mailingListMembers, { listId, optinId });
    } catch (e) {
      if (!isDuplicate(e)) throw e; // already on that list
    }
  }
};

/** Who is on which list: subscriber id to list ids. */
export const listsByOptin = async (db: Db, tenantId: string): Promise<Map<string, string[]>> => {
  const map = new Map<string, string[]>();
  for (const m of await scoped(db, { tenantId }).select(mailingListMembers)) map.set(m.optinId, [...(map.get(m.optinId) ?? []), m.listId]);
  return map;
};

/** The Master sets exactly which lists one subscriber is on (none is allowed). Ids that are not this tenant's lists are ignored. */
export const setOptinLists = async (db: Db, tenantId: string, optinId: string, requested: string[]) => {
  const optin = (await scoped(db, { tenantId }).select(emailOptins, eq(emailOptins.id, optinId)).limit(1))[0];
  if (!optin) throw new MailingListError("That subscriber no longer exists.");
  const wanted = await validIds(db, tenantId, requested);
  await scoped(db, { tenantId }).remove(mailingListMembers, eq(mailingListMembers.optinId, optinId));
  await addOptinToLists(db, tenantId, optinId, wanted);
};

/** The Master changes a list's name and description. The default list can be renamed too. */
export const updateMailingList = async (db: Db, tenantId: string, listId: string, raw: { name: unknown; description: unknown }) => {
  const input = cleanListInput(raw);
  const list = (await scoped(db, { tenantId }).select(mailingLists, eq(mailingLists.id, listId)).limit(1))[0];
  if (!list) throw new MailingListError("That mailing list no longer exists.");
  try {
    await scoped(db, { tenantId }).update(mailingLists, { name: input.name, description: input.description }, eq(mailingLists.id, listId));
  } catch (e) {
    if (isDuplicate(e)) throw new MailingListError("A mailing list with that name already exists.");
    throw e;
  }
};

/** Makes one list the default. The new one is marked first, so there is never a moment with no default list. */
export const setDefaultMailingList = async (db: Db, tenantId: string, listId: string) => {
  const list = (await scoped(db, { tenantId }).select(mailingLists, eq(mailingLists.id, listId)).limit(1))[0];
  if (!list) throw new MailingListError("That mailing list no longer exists.");
  await scoped(db, { tenantId }).update(mailingLists, { isDefault: true }, eq(mailingLists.id, listId));
  await scoped(db, { tenantId }).update(mailingLists, { isDefault: false }, ne(mailingLists.id, listId));
};

/** Deletes a list and who is on it. The subscribers stay. The default list cannot be deleted. Sign-up forms that point at a deleted list fall back to the default list. */
export const deleteMailingList = async (db: Db, tenantId: string, listId: string) => {
  const list = (await scoped(db, { tenantId }).select(mailingLists, eq(mailingLists.id, listId)).limit(1))[0];
  if (!list) throw new MailingListError("That mailing list no longer exists.");
  if (list.isDefault) throw new MailingListError("The default list cannot be deleted. Rename it instead.");
  await scoped(db, { tenantId }).remove(mailingListMembers, eq(mailingListMembers.listId, listId));
  await scoped(db, { tenantId }).remove(mailingLists, eq(mailingLists.id, listId));
};

/** Moves the given subscribers onto one list: they leave every other list. Ids that are not this tenant's subscribers are ignored. Returns how many were moved. */
export const moveOptinsToList = async (db: Db, tenantId: string, optinIds: string[], listId: string): Promise<number> => {
  const list = (await scoped(db, { tenantId }).select(mailingLists, eq(mailingLists.id, listId)).limit(1))[0];
  if (!list) throw new MailingListError("Choose a mailing list that exists.");
  const wanted = [...new Set(optinIds.map((s) => s.trim()).filter(Boolean))].slice(0, 500);
  if (wanted.length === 0) throw new MailingListError("Tick at least one subscriber first.");
  const found = (await scoped(db, { tenantId }).select(emailOptins, inArray(emailOptins.id, wanted))).map((r) => r.id);
  if (found.length === 0) throw new MailingListError("Those subscribers no longer exist.");
  await scoped(db, { tenantId }).remove(mailingListMembers, inArray(mailingListMembers.optinId, found));
  for (const id of found) await addOptinToLists(db, tenantId, id, [listId]);
  return found.length;
};

export { MailingListError };
