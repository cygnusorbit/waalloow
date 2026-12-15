import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { isMaster } from "../auth/master.ts";
import { account, bsProjects, creditLedger, csAssets, emailOptins, orders, session, staffMembers, tenantUsers, twoFactor, user, userSubscriptions, workspaceBrandKits, workspaceInvites, workspaceMembers, workspaces } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import type { TenantStorage } from "../storage/local.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class AccountError extends Error {}

export const updateDisplayName = async (db: Db, userId: string, name: string): Promise<string> => {
  const clean = name.replace(/\s+/g, " ").trim();
  if (clean.length < 1 || clean.length > 80) throw new AccountError("Your name must be 1 to 80 characters.");
  await db.update(user).set({ name: clean }).where(eq(user.id, userId));
  return clean;
};

/** Everything we keep about one person in this tenant, as plain data they can download. Files (images, videos) are not included. */
export const exportUserData = async (db: Db, tenantId: string, userId: string) => {
  const [u] = await db.select({ id: user.id, email: user.email, name: user.name, createdAt: user.createdAt }).from(user).where(eq(user.id, userId)).limit(1);
  if (!u) throw new AccountError("Account not found.");
  const s = scoped(db, { tenantId });
  return {
    exportedAt: new Date().toISOString(),
    profile: u,
    backdrops: await s.select(bsProjects, eq(bsProjects.userId, userId)),
    creativeStudioFiles: await s.select(csAssets, eq(csAssets.userId, userId)),
    credits: await s.select(creditLedger, eq(creditLedger.userId, userId)),
    orders: await s.select(orders, eq(orders.userId, userId)),
    subscriptions: await s.select(userSubscriptions, eq(userSubscriptions.userId, userId)),
    emailConsent: await s.select(emailOptins, eq(emailOptins.email, u.email.toLowerCase())),
  };
};

/**
 * Deletes a person's data in this tenant: backdrops and their files, credits, subscriptions and membership.
 * Orders, payments and invoices stay, because accounting records must be kept; the marketing consent record stays
 * as an unsubscribed entry so we never email the address again. If they belong to no other tenant, the login itself is deleted too.
 */
export const deleteAccount = async (db: Db, storage: TenantStorage, tenantId: string, userId: string): Promise<void> => {
  if (await isMaster(db, userId)) throw new AccountError("The Master account cannot be deleted here.");
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId)).limit(1);
  if (!u) throw new AccountError("Account not found.");
  const s = scoped(db, { tenantId });
  const projects = await s.select(bsProjects, eq(bsProjects.userId, userId));
  for (const p of projects) await storage.removeFolder(tenantId, `bs/${p.id}`);
  await s.remove(bsProjects, eq(bsProjects.userId, userId));
  for (const a of await s.select(csAssets, eq(csAssets.userId, userId))) await storage.removeFolder(tenantId, `cs/${a.id}`);
  await s.remove(csAssets, eq(csAssets.userId, userId));
  await s.remove(creditLedger, eq(creditLedger.userId, userId));
  await s.remove(userSubscriptions, eq(userSubscriptions.userId, userId));
  await s.update(emailOptins, { userId: null, optedOutAt: new Date() }, eq(emailOptins.email, u.email.toLowerCase()));
  // Workspaces: leave every team, and take your own workspace (its members, invites, brand kit and logo) with you.
  const mine = await s.select(workspaces, eq(workspaces.ownerUserId, userId));
  for (const w of mine) {
    await storage.removeFolder(tenantId, `brand/${w.id}`);
    for (const a of await s.select(csAssets, eq(csAssets.workspaceId, w.id))) await storage.removeFolder(tenantId, `cs/${a.id}`);
    await s.remove(csAssets, eq(csAssets.workspaceId, w.id));
    await s.remove(workspaceInvites, eq(workspaceInvites.workspaceId, w.id));
    await s.remove(workspaceBrandKits, eq(workspaceBrandKits.workspaceId, w.id));
    await s.remove(workspaceMembers, eq(workspaceMembers.workspaceId, w.id));
    await s.remove(workspaces, eq(workspaces.id, w.id));
  }
  await s.remove(workspaceMembers, eq(workspaceMembers.userId, userId));
  await s.remove(staffMembers, eq(staffMembers.userId, userId));
  await s.remove(tenantUsers, eq(tenantUsers.userId, userId));
  const [other] = await db.select({ id: tenantUsers.id }).from(tenantUsers).where(eq(tenantUsers.userId, userId)).limit(1);
  if (!other) {
    await db.delete(session).where(eq(session.userId, userId));
    await db.delete(account).where(eq(account.userId, userId));
    await db.delete(twoFactor).where(eq(twoFactor.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  } else {
    await db.delete(session).where(eq(session.userId, userId));
  }
};
