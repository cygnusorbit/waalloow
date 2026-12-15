"use server";
import { revalidatePath } from "next/cache";
import { requireMaster } from "../auth/require-master.tsx";
import { getRequestTenant } from "../auth/request-context.ts";
import { writeAudit } from "../audit/log.ts";
import { getDb } from "../db/client.ts";
import { platformManifest } from "../modules/core.ts";
import { modules } from "../../registry.ts";
import { saveMenuOrder } from "./order.ts";

export async function saveMenuOrderAction(surface: "app" | "admin", keys: string[]): Promise<{ ok: boolean }> {
  const session = await requireMaster();
  const { tenant } = await getRequestTenant();
  const knownKeys = [platformManifest, ...modules].flatMap((m) => m.menu).filter((i) => i.surface === surface).map((i) => i.key);
  const db = getDb();
  await saveMenuOrder(db, { tenantId: tenant.id, surface, keys, knownKeys });
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "menu.reorder", target: surface });
  revalidatePath("/", "layout");
  return { ok: true };
}
