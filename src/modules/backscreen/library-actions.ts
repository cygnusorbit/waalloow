"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../../core/auth/require-master.tsx";
import { getRequestTenant } from "../../core/auth/request-context.ts";
import { writeAudit } from "../../core/audit/log.ts";
import { getDb } from "../../core/db/client.ts";
import { getStorage } from "../../core/storage/local.ts";
import { addBackdrop, BackdropError, removeBackdrop, updateBackdrop } from "./library.ts";

export type BackdropFormState = { error?: string; saved?: boolean } | undefined;

const fields = (form: FormData) => ({ name: form.get("name"), x: form.get("wallX"), y: form.get("wallY"), w: form.get("wallW"), h: form.get("wallH"), enabled: form.get("enabled") === "on" });

/** The Master adds a backdrop picture with its logo spot. Logged. */
export async function addBackdropAction(_prev: BackdropFormState, form: FormData): Promise<BackdropFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const file = form.get("file");
  try {
    if (!(file instanceof File) || file.size === 0) throw new BackdropError("Choose a picture first.");
    const id = await addBackdrop(db, getStorage(), tenant.id, { ...fields(form), file: Buffer.from(await file.arrayBuffer()) });
    await writeAudit(db, tenant.id, { actorId: session.user.id, action: "backdrop.add", target: id });
  } catch (e) {
    if (e instanceof BackdropError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin/backdrop-library");
  return { saved: true };
}

/** The Master changes a backdrop's name, logo spot or on/off. The picture itself is not replaced here. Logged. */
export async function updateBackdropAction(id: string, _prev: BackdropFormState, form: FormData): Promise<BackdropFormState> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await updateBackdrop(db, tenant.id, id, fields(form));
  } catch (e) {
    if (e instanceof BackdropError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "backdrop.update", target: id });
  revalidatePath("/admin/backdrop-library");
  return { saved: true };
}

/** The Master deletes a backdrop and its pictures. Logged. */
export async function deleteBackdropAction(id: string): Promise<{ error?: string } | undefined> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const db = getDb();
  try {
    await removeBackdrop(db, getStorage(), tenant.id, id);
  } catch (e) {
    if (e instanceof BackdropError) return { error: e.message };
    throw e;
  }
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "backdrop.delete", target: id });
  revalidatePath("/admin/backdrop-library");
  return undefined;
}
