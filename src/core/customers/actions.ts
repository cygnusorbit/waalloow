"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { getAuth } from "../auth/index.ts";
import { writeAudit } from "../audit/log.ts";
import { revalidatePath } from "next/cache";
import { AccountError, deleteAccount } from "../account/account.ts";
import { getDb } from "../db/client.ts";
import { getStorage } from "../storage/local.ts";
import { assertCanViewAs, findMemberByEmail, PeopleError, setMemberRole, setSuspended, TENANT_ROLES, type TenantRole } from "./people.ts";

const back = (path: string, msg: string): never => redirect(`${path}?msg=${encodeURIComponent(msg)}`);

/** Runs one action on another person; a refused action goes back to the page with the reason. */
async function run(path: string, work: (ctx: { actorId: string; tenantId: string; db: ReturnType<typeof getDb> }) => Promise<string>): Promise<never> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  let message: string;
  try {
    message = await work({ actorId: session.user.id, tenantId: tenant.id, db: getDb() });
  } catch (e) {
    if (e instanceof PeopleError) return back(path, e.message);
    throw e;
  }
  return back(path, message);
}

export async function suspendCustomerAction(form: FormData): Promise<void> {
  const targetId = String(form.get("userId") ?? "");
  const suspended = form.get("suspended") === "1";
  await run("/admin/customers", async ({ actorId, tenantId, db }) => {
    await setSuspended(db, tenantId, { actorId, targetId, suspended });
    await writeAudit(db, tenantId, { actorId, action: suspended ? "customer.suspend" : "customer.unsuspend", target: targetId });
    return suspended ? "Customer suspended and signed out." : "Customer can sign in again.";
  });
}

export async function setRoleAction(form: FormData): Promise<void> {
  const role = String(form.get("role") ?? "") as TenantRole;
  const byEmail = String(form.get("email") ?? "").trim();
  await run("/admin/staff", async ({ actorId, tenantId, db }) => {
    const targetId = byEmail ? await findMemberByEmail(db, tenantId, byEmail) : String(form.get("userId") ?? "");
    if (!targetId) throw new PeopleError("No customer with that email. They need to sign up first.");
    if (!TENANT_ROLES.includes(role)) throw new PeopleError("Choose a valid role.");
    const r = await setMemberRole(db, tenantId, { actorId, targetId, role });
    await writeAudit(db, tenantId, { actorId, action: "member.role", target: targetId, detail: r });
    return `Role changed from ${r.from} to ${r.to}.`;
  });
}

/** Master opens the customer app as this person. Logged at start and stop, and the customer app shows a banner. */
export async function viewAsCustomerAction(form: FormData): Promise<void> {
  const targetId = String(form.get("userId") ?? "");
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await assertCanViewAs(db, tenant.id, session.user.id, targetId);
  } catch (e) {
    if (e instanceof PeopleError) return back("/admin/customers", e.message);
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "impersonate.start", target: targetId });
  await getAuth().api.impersonateUser({ body: { userId: targetId }, headers: await headers() });
  redirect("/app");
}

/** Ends "view as customer" and returns to the Master's own session. */
export async function stopViewingAction(): Promise<void> {
  const { tenant } = await getRequestTenant();
  const h = await headers();
  const current = await getAuth().api.getSession({ headers: h });
  const masterId = (current?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy;
  if (!current || !masterId) redirect("/app");
  await getAuth().api.stopImpersonating({ headers: h });
  await writeAudit(getDb(), tenant.id, { actorId: masterId as string, action: "impersonate.stop", target: current.user.id });
  redirect("/admin/customers");
}

/** The Master deletes a customer. Their backdrops, files, credits and plan go; orders and invoices stay (accounting records). */
export async function deleteCustomerAction(targetId: string): Promise<{ error?: string } | undefined> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  if (targetId === session.user.id) return { error: "You cannot delete your own account here." };
  try {
    await deleteAccount(db, getStorage(), tenant.id, targetId);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "customer.delete", target: targetId });
  } catch (e) {
    if (e instanceof AccountError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/customers");
  return undefined;
}
