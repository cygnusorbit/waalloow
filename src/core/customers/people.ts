import { and, count, eq, inArray, like, ne, or, sum } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { isMaster } from "../auth/master.ts";
import { bsProjects, creditLedger, session, tenantUsers, user } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class PeopleError extends Error {}

export const TENANT_ROLES = ["owner", "admin", "staff", "member"] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

export type Customer = { id: string; email: string; name: string; role: TenantRole; banned: boolean; createdAt: Date; credits: number; backdrops: number };

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Everyone who belongs to this tenant, newest first, with their credit balance and backdrop count. */
export const listCustomers = async (db: Db, tenantId: string, opts: { q?: string; roles?: TenantRole[]; limit?: number } = {}): Promise<Customer[]> => {
  const q = opts.q?.trim().toLowerCase();
  const where = and(
    eq(tenantUsers.tenantId, tenantId),
    opts.roles ? inArray(tenantUsers.role, opts.roles) : undefined,
    q ? or(like(user.email, `%${escapeLike(q)}%`), like(user.name, `%${escapeLike(q)}%`)) : undefined,
  );
  const people = await db
    .select({ id: user.id, email: user.email, name: user.name, role: tenantUsers.role, banned: user.banned, createdAt: user.createdAt })
    .from(tenantUsers)
    .innerJoin(user, eq(user.id, tenantUsers.userId))
    .where(where)
    .orderBy(user.createdAt)
    .limit(opts.limit ?? 200);
  if (people.length === 0) return [];
  const ids = people.map((p) => p.id);
  const balances = await db
    .select({ userId: creditLedger.userId, total: sum(creditLedger.delta) })
    .from(creditLedger)
    .where(and(eq(creditLedger.tenantId, tenantId), inArray(creditLedger.userId, ids)))
    .groupBy(creditLedger.userId);
  const projects = await db
    .select({ userId: bsProjects.userId, n: count() })
    .from(bsProjects)
    .where(and(eq(bsProjects.tenantId, tenantId), inArray(bsProjects.userId, ids)))
    .groupBy(bsProjects.userId);
  const credit = new Map(balances.map((b) => [b.userId, Number(b.total ?? 0)]));
  const made = new Map(projects.map((p) => [p.userId, p.n]));
  return people.map((p) => ({ ...p, banned: Boolean(p.banned), credits: credit.get(p.id) ?? 0, backdrops: made.get(p.id) ?? 0 }));
};

const membership = async (db: Db, tenantId: string, userId: string) =>
  (await scoped(db, { tenantId }).select(tenantUsers, eq(tenantUsers.userId, userId)).limit(1))[0] ?? null;

/** The same checks for every action done to another person: they must belong to this tenant and must not be the actor or the Master. */
const requireTarget = async (db: Db, tenantId: string, actorId: string, targetId: string) => {
  if (targetId === actorId) throw new PeopleError("You cannot do this to your own account.");
  const m = await membership(db, tenantId, targetId);
  if (!m) throw new PeopleError("That person is not a customer of this site.");
  if (await isMaster(db, targetId)) throw new PeopleError("The Master account cannot be changed here.");
  const [u] = await db.select({ email: user.email, banned: user.banned }).from(user).where(eq(user.id, targetId)).limit(1);
  if (!u) throw new PeopleError("That person was not found.");
  return { role: m.role, email: u.email, banned: Boolean(u.banned) };
};

/** Suspending blocks sign-in and ends every open session. Un-suspending allows sign-in again. */
export const setSuspended = async (db: Db, tenantId: string, args: { actorId: string; targetId: string; suspended: boolean; reason?: string }) => {
  await requireTarget(db, tenantId, args.actorId, args.targetId);
  await db.update(user).set({ banned: args.suspended, banReason: args.suspended ? (args.reason?.slice(0, 200) ?? "Suspended by the Master") : null }).where(eq(user.id, args.targetId));
  if (args.suspended) await db.delete(session).where(eq(session.userId, args.targetId));
};

/** Checks that the Master may view as this person (a customer of this tenant who is not suspended). Returns their email. */
export const assertCanViewAs = async (db: Db, tenantId: string, actorId: string, targetId: string): Promise<string> => {
  const t = await requireTarget(db, tenantId, actorId, targetId);
  if (t.banned) throw new PeopleError("This customer is suspended.");
  return t.email;
};

/** Changes a person's role in this tenant. The last owner cannot be demoted, and nobody changes their own role. */
export const setMemberRole = async (db: Db, tenantId: string, args: { actorId: string; targetId: string; role: TenantRole }) => {
  if (!(TENANT_ROLES as readonly string[]).includes(args.role)) throw new PeopleError("Choose a valid role.");
  const t = await requireTarget(db, tenantId, args.actorId, args.targetId);
  if (t.role === "owner" && args.role !== "owner") {
    const [owners] = await db.select({ n: count() }).from(tenantUsers).where(and(eq(tenantUsers.tenantId, tenantId), eq(tenantUsers.role, "owner"), ne(tenantUsers.userId, args.targetId)));
    if (!owners || owners.n === 0) throw new PeopleError("There must be at least one owner.");
  }
  await scoped(db, { tenantId }).update(tenantUsers, { role: args.role }, eq(tenantUsers.userId, args.targetId));
  return { from: t.role, to: args.role };
};

/** Finds a customer of this tenant by email, for forms that take an address. */
export const findMemberByEmail = async (db: Db, tenantId: string, email: string): Promise<string | null> => {
  const [row] = await db
    .select({ id: user.id })
    .from(tenantUsers)
    .innerJoin(user, eq(user.id, tenantUsers.userId))
    .where(and(eq(tenantUsers.tenantId, tenantId), eq(user.email, email.trim().toLowerCase())))
    .limit(1);
  return row?.id ?? null;
};
