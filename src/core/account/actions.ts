"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireCustomer } from "../auth/request-context.ts";
import { getAuth } from "../auth/index.ts";
import { writeAudit } from "../audit/log.ts";
import { optOut } from "../email/optins.ts";
import { getStorage } from "../storage/local.ts";
import { AccountError, deleteAccount, updateDisplayName } from "./account.ts";

export type AccountState = { error?: string; saved?: boolean } | undefined;

/** Someone viewing as a customer may look but not change account details (plan section 6). */
const refuseWhileViewing = (session: { session: unknown }) => {
  if ((session.session as { impersonatedBy?: string | null }).impersonatedBy) throw new AccountError("You are viewing as this customer, so account changes are turned off.");
};

async function guarded(work: () => Promise<AccountState>): Promise<AccountState> {
  try {
    return await work();
  } catch (e) {
    if (e instanceof AccountError) return { error: e.message };
    throw e;
  }
}

export async function saveProfileAction(_p: AccountState, form: FormData): Promise<AccountState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    await updateDisplayName(db, session.user.id, String(form.get("name") ?? ""));
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "account.profile", target: session.user.id });
    revalidatePath("/app/account");
    return { saved: true };
  });
}

export async function unsubscribeMarketingAction(): Promise<AccountState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    await optOut(db, tenant.id, session.user.email);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "account.unsubscribe", target: session.user.id });
    revalidatePath("/app/account");
    return { saved: true };
  });
}

export async function signOutOtherDevicesAction(): Promise<AccountState> {
  const { session, tenant, db } = await requireCustomer();
  return guarded(async () => {
    refuseWhileViewing(session);
    await getAuth().api.revokeOtherSessions({ headers: await headers() });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "account.sign-out-others", target: session.user.id });
    return { saved: true };
  });
}

/** Deletes the account after the person types their email. Ends their session and goes to the home page. */
export async function deleteAccountAction(_p: AccountState, form: FormData): Promise<AccountState> {
  const { session, tenant, db } = await requireCustomer();
  const result = await guarded(async () => {
    refuseWhileViewing(session);
    if (String(form.get("confirm") ?? "").trim().toLowerCase() !== session.user.email.toLowerCase()) throw new AccountError("Type your email address exactly to confirm.");
    await deleteAccount(db, getStorage(), tenant.id, session.user.id);
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "account.delete", target: session.user.id });
    return { saved: true };
  });
  if (result?.saved) redirect("/?account=deleted");
  return result;
}
