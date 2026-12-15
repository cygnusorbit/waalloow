import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDb } from "../db/client.ts";
import { tenantUsers } from "../db/schema.ts";
import { resolveTenantByHost } from "../tenancy/resolve.ts";
import { getAuth } from "./index.ts";

export const platformHosts = (): string[] => (process.env.PLATFORM_HOSTS ?? "localhost").split(",").map((h) => h.trim()).filter(Boolean);

/** The tenant this request is for, from the Host header (never from user input). */
export const getRequestTenant = async () => {
  const h = await headers();
  const tenant = await resolveTenantByHost(getDb(), h.get("host"), platformHosts());
  if (!tenant) notFound();
  return { tenant, origin: `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}` };
};

/** For customer pages: signed in, and a member of the tenant this host belongs to. */
export const requireCustomer = async () => {
  const { tenant, origin } = await getRequestTenant();
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const db = getDb();
  const [member] = await db
    .select({ role: tenantUsers.role })
    .from(tenantUsers)
    .where(and(eq(tenantUsers.tenantId, tenant.id), eq(tenantUsers.userId, session.user.id)))
    .limit(1);
  if (!member) redirect("/login?error=not-allowed");
  return { session, tenant, origin, role: member.role, db };
};
