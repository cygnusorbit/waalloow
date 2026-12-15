"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { requireMaster } from "../../core/auth/require-master.tsx";
import { RefundError, refundOrder } from "../../core/billing/refunds.ts";
import { bsProjects } from "../../core/db/schema.ts";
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

export type RefundState = { error?: string; done?: string } | undefined;

/** Master only. Refunds a whole paid order, takes back its credits, and locks a backdrop again. */
export async function refundOrderAction(tenantId: string, orderId: string, _p: RefundState, form: FormData): Promise<RefundState> {
  const session = await requireMaster();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const deps = buildDeps(origin);
  try {
    if (form.get("confirm") !== "on") return { error: "Switch on the confirmation first: a refund cannot be undone." };
    const r = await refundOrder(deps, {
      tenantId, orderId, actorId: session.user.id, elsewhere: form.get("elsewhere") === "on",
      onRefunded: async (id) => {
        await deps.db.update(bsProjects).set({ status: "awaiting_payment" }).where(and(eq(bsProjects.orderId, id), eq(bsProjects.tenantId, tenantId)));
      },
    });
    revalidatePath("/admin/refunds-coupons");
    revalidatePath("/admin/orders");
    return { done: r.creditsTaken > 0 ? `Refunded. ${r.creditsTaken} credits were taken back.` : "Refunded." };
  } catch (e) {
    if (e instanceof RefundError) return { error: e.message };
    return { error: e instanceof Error ? `The refund did not go through: ${e.message}` : "The refund did not go through." };
  }
}
