import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { bsProjects, shareLinks } from "../../core/db/schema.ts";
import { scoped } from "../../core/db/scoped.ts";
import { MAX_ACTIVE_LINKS, expiryFor, hashShareToken, isShareToken, newShareToken, shareState, type ShareState } from "./share-rules.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class ShareError extends Error {}

export type ShareLinkRow = { id: string; createdAt: Date; expiresAt: Date | null; state: ShareState };

const ownedProject = async (db: Db, tenantId: string, userId: string, projectId: string) => {
  const [p] = await scoped(db, { tenantId }).select(bsProjects, and(eq(bsProjects.id, projectId), eq(bsProjects.userId, userId))).limit(1);
  if (!p) throw new ShareError("Backdrop not found.");
  return p;
};

/** The owner makes a link. The token is returned once and only its hash is kept. */
export const createShareLink = async (db: Db, tenantId: string, userId: string, projectId: string, expiryChoice: string, now = new Date()): Promise<{ id: string; token: string }> => {
  await ownedProject(db, tenantId, userId, projectId);
  const expiresAt = expiryFor(expiryChoice, now);
  if (expiresAt === undefined) throw new ShareError("Choose how long the link should work.");
  const s = scoped(db, { tenantId });
  const live = (await s.select(shareLinks, and(eq(shareLinks.projectId, projectId), isNull(shareLinks.revokedAt))).limit(200)).filter((l) => shareState(l, now) === "active");
  if (live.length >= MAX_ACTIVE_LINKS) throw new ShareError(`This backdrop already has ${MAX_ACTIVE_LINKS} links that work. Turn one off first.`);
  const token = newShareToken();
  const id = randomUUID();
  await s.insert(shareLinks, { id, projectId, createdBy: userId, tokenHash: hashShareToken(token), expiresAt });
  return { id, token };
};

export const listShareLinks = async (db: Db, tenantId: string, userId: string, projectId: string, now = new Date()): Promise<ShareLinkRow[]> => {
  await ownedProject(db, tenantId, userId, projectId);
  const rows = await scoped(db, { tenantId }).select(shareLinks, eq(shareLinks.projectId, projectId)).orderBy(desc(shareLinks.createdAt)).limit(50);
  return rows.map((l) => ({ id: l.id, createdAt: l.createdAt, expiresAt: l.expiresAt, state: shareState(l, now) }));
};

export const revokeShareLink = async (db: Db, tenantId: string, userId: string, linkId: string, now = new Date()): Promise<string> => {
  const s = scoped(db, { tenantId });
  const [l] = await s.select(shareLinks, eq(shareLinks.id, linkId)).limit(1);
  if (!l) throw new ShareError("Link not found.");
  await ownedProject(db, tenantId, userId, l.projectId);
  await s.update(shareLinks, { revokedAt: now }, and(eq(shareLinks.id, linkId), isNull(shareLinks.revokedAt))!);
  return l.projectId;
};

/** Public lookup. Returns the project's id, owner and brand name only when the link is valid, so a wrong, off or expired link all look the same. */
export const openShareLink = async (db: Db, tenantId: string, token: string, now = new Date()): Promise<{ projectId: string; ownerId: string; brandName: string } | null> => {
  if (!isShareToken(token)) return null;
  const s = scoped(db, { tenantId });
  const [l] = await s.select(shareLinks, eq(shareLinks.tokenHash, hashShareToken(token))).limit(1);
  if (!l || shareState(l, now) !== "active") return null;
  const [p] = await s.select(bsProjects, eq(bsProjects.id, l.projectId)).limit(1);
  return p ? { projectId: p.id, ownerId: p.userId, brandName: p.brandName } : null;
};

export const removeShareLinksOfProject = async (db: Db, tenantId: string, projectId: string) => {
  await scoped(db, { tenantId }).remove(shareLinks, eq(shareLinks.projectId, projectId));
};
export const removeShareLinksOfUser = async (db: Db, tenantId: string, userId: string) => {
  await scoped(db, { tenantId }).remove(shareLinks, eq(shareLinks.createdBy, userId));
};
