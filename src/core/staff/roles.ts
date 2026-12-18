import { eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { scoped } from "../db/scoped.ts";
import { staffMembers, user } from "../db/schema.ts";

type Db = MySql2Database<Record<string, unknown>>;
export class StaffError extends Error {}

/** The staff admin roles of plan 3a item 7 and what each one may open on /admin. */
export const STAFF_ROLES = {
  editor: { label: "editor", help: "Pages, themes, interface labels, appearance defaults, legal pages, SEO and redirects, In-app banners.", areas: ["content"] },
  support: { label: "support", help: "Look up customers, orders and subscriptions (read only).", areas: ["support"] },
  finance: { label: "finance", help: "Dashboard, orders, subscriptions, refunds and coupons.", areas: ["finance"] },
} as const;
export type StaffRole = keyof typeof STAFF_ROLES;
export type Area = "content" | "support" | "finance";
export const isStaffRole = (s: string): s is StaffRole => s in STAFF_ROLES;

/** Admin menu items by key and the areas that may see them. An item not listed here is for the Master only. */
export const ITEM_AREAS: Record<string, Area[]> = {
  "admin.dashboard": ["finance"],
  "admin.pages": ["content"],
  "admin.themes": ["content"],
  "admin.legal-pages": ["content"],
  "admin.seo": ["content"],
  "admin.interface-labels": ["content"],
  "admin.notice": ["content"],
  "admin.customers": ["support"],
  "admin.orders": ["support", "finance"],
  "admin.subscriptions": ["support", "finance"],
  "admin.refunds": ["finance"],
  "admin.coupons": ["finance"],
  // Every staff role can set up its own two-factor sign-in.
  "admin.security": ["content", "support", "finance"],
};

export const areasOf = (role: StaffRole | null): readonly Area[] => (role ? STAFF_ROLES[role].areas : []);
export const roleCanOpen = (role: StaffRole | null, itemKey: string): boolean => (ITEM_AREAS[itemKey] ?? []).some((a) => areasOf(role).includes(a));

/** Staff are held at the Security page until they have two-factor, but only while the Master requires it. The Master is never held (the Master sets the rule). */
export const staffMustSetUpTwoFactor = (a: { master: boolean; required: boolean; twoFactorEnabled: boolean }): boolean => !a.master && a.required && !a.twoFactorEnabled;

export const getStaffRole = async (db: Db, tenantId: string, userId: string): Promise<StaffRole | null> => {
  const [row] = await scoped(db, { tenantId }).select(staffMembers, eq(staffMembers.userId, userId)).limit(1);
  return row ? (row.role as StaffRole) : null;
};

export const listStaff = async (db: Db, tenantId: string) =>
  db
    .select({ id: staffMembers.id, userId: staffMembers.userId, role: staffMembers.role, email: user.email, name: user.name })
    .from(staffMembers)
    .innerJoin(user, eq(user.id, staffMembers.userId))
    .where(eq(staffMembers.tenantId, tenantId));

/** Give an existing customer a staff role by email. They sign in as usual; the Master login is never changed here. */
export const setStaffRole = async (db: Db, tenantId: string, email: string, role: string): Promise<{ userId: string }> => {
  if (!isStaffRole(role)) throw new StaffError("Choose editor, support or finance.");
  const clean = email.trim().toLowerCase();
  const [u] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.email, clean)).limit(1);
  if (!u) throw new StaffError("No customer has that email. Ask them to sign in once first.");
  if (u.role === "admin") throw new StaffError("That person is the Master and already has every right.");
  const s = scoped(db, { tenantId });
  const [existing] = await s.select(staffMembers, eq(staffMembers.userId, u.id)).limit(1);
  if (existing) await s.update(staffMembers, { role }, eq(staffMembers.userId, u.id));
  else await s.insert(staffMembers, { id: crypto.randomUUID(), userId: u.id, role });
  return { userId: u.id };
};

export const removeStaff = async (db: Db, tenantId: string, userId: string): Promise<void> => {
  await scoped(db, { tenantId }).remove(staffMembers, eq(staffMembers.userId, userId));
};
