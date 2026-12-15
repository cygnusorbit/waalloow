"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireMaster } from "../../core/auth/require-master.tsx";
import { buildDeps } from "./deps.ts";
import { BackscreenError, markOrderPaid } from "./service.ts";

/** Master only. Confirms a manual payment: unlocks the file and emails the customer. */
export async function markPaidAction(tenantId: string, orderId: string): Promise<void> {
  const session = await requireMaster();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  try {
    await markOrderPaid(buildDeps(origin), { tenantId, orderId, actorId: session.user.id });
  } catch (e) {
    if (!(e instanceof BackscreenError)) throw e;
  }
  revalidatePath("/admin/orders");
}
