import { and, count, desc, eq, inArray, isNull, like, ne, notInArray, or, sql, sum } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { isMaster } from "../auth/master.ts";
import { bsProjects, creditLedger, session, tenantUsers, user, userSubscriptions } from "../db/schema.ts";
import { scoped } from "../db/scoped.ts";
import { listPlans } from "../plans/service.ts";
import { type CurrentPlan, currentPlans, FREE_KEY, freePlanOf } from "./customer-plans.ts";
import type { CustomerListQuery } from "./query.ts";

type Db = MySql2Database<Record<string, unknown>>;

export class PeopleError extends Error {}

export const TENANT_ROLES = ["owner", "admin", "staff", "member"] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

export type Customer = { id: string; email: string; name: string; role: TenantRole; banned: boolean; createdAt: Date; credits: number; backdrops: number };

export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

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
  return attachTotals(db, tenantId, people);
};

type Person = { id: string; email: string; name: string; role: TenantRole; banned: boolean | null; createdAt: Date };

/** Adds each person's credit balance and backdrop count. */
const attachTotals = async (db: Db, tenantId: string, people: Person[]): Promise<Customer[]> => {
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

export type CustomerRow = Customer & { plan: CurrentPlan };
export type CustomerStats = { total: number; paid: number; active: number; suspended: number; newThisWeek: number };

const WEEK = 7 * 86_400_000;

/**
 * One page of customers for the admin list, with the filters applied in the database, and the numbers for the cards on top (whole site, not just this page).
 * With query.ids it returns exactly those people and no paging (for exporting a selection).
 */
export const queryCustomers = async (db: Db, tenantId: string, query: CustomerListQuery, now = new Date()) => {
  const plans = await listPlans(db);
  const subs = await scoped(db, { tenantId }).select(userSubscriptions, inArray(userSubscriptions.status, ["active", "past_due"])).limit(20000);
  const current = currentPlans(subs, plans, now);
  const free = freePlanOf(plans);
  const q = query.q?.toLowerCase();
  let byPlan;
  if (query.plan === FREE_KEY) {
    const others = [...current].filter(([, p]) => p.key !== FREE_KEY).map(([id]) => id);
    byPlan = others.length ? notInArray(user.id, others) : undefined;
  } else if (query.plan) {
    const hits = [...current].filter(([, p]) => p.key === query.plan).map(([id]) => id);
    byPlan = hits.length ? inArray(user.id, hits) : sql`1 = 0`;
  }
  const where = and(
    eq(tenantUsers.tenantId, tenantId),
    query.role ? eq(tenantUsers.role, query.role) : undefined,
    query.status === "suspended" ? eq(user.banned, true) : query.status === "active" ? or(eq(user.banned, false), isNull(user.banned)) : undefined,
    q ? or(like(user.email, `%${escapeLike(q)}%`), like(user.name, `%${escapeLike(q)}%`)) : undefined,
    query.ids.length ? inArray(user.id, query.ids) : undefined,
    byPlan,
  );
  const [match] = await db.select({ n: count() }).from(tenantUsers).innerJoin(user, eq(user.id, tenantUsers.userId)).where(where);
  const total = match?.n ?? 0;
  const exporting = query.ids.length > 0;
  const pages = Math.max(1, Math.ceil(total / query.per));
  const page = Math.min(query.page, pages);
  const people = await db
    .select({ id: user.id, email: user.email, name: user.name, role: tenantUsers.role, banned: user.banned, createdAt: user.createdAt })
    .from(tenantUsers)
    .innerJoin(user, eq(user.id, tenantUsers.userId))
    .where(where)
    .orderBy(desc(user.createdAt))
    .limit(exporting ? 100000 : query.per)
    .offset(exporting ? 0 : (page - 1) * query.per);
  const rows: CustomerRow[] = (await attachTotals(db, tenantId, people)).map((c) => ({ ...c, plan: current.get(c.id) ?? free }));
  const [all] = await db
    .select({ total: count(), suspended: sql<string>`coalesce(sum(${user.banned} = true), 0)`, fresh: sql<string>`coalesce(sum(${user.createdAt} >= ${new Date(now.getTime() - WEEK)}), 0)` })
    .from(tenantUsers)
    .innerJoin(user, eq(user.id, tenantUsers.userId))
    .where(eq(tenantUsers.tenantId, tenantId));
  const suspended = Number(all?.suspended ?? 0);
  // A subscription whose person is gone (or belongs to another tenant) is not a customer, so it is not counted as a paid one.
  const memberIds = new Set((await db.select({ id: tenantUsers.userId }).from(tenantUsers).where(eq(tenantUsers.tenantId, tenantId))).map((m) => m.id));
  const stats: CustomerStats = { total: all?.total ?? 0, paid: [...current].filter(([id, p]) => memberIds.has(id) && p.paid).length, suspended, active: (all?.total ?? 0) - suspended, newThisWeek: Number(all?.fresh ?? 0) };
  return { rows, total, page, pages, stats, planChoices: [{ key: FREE_KEY, name: free.name }, ...plans.filter((p) => p.key !== FREE_KEY).map((p) => ({ key: p.key, name: p.name }))] };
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
