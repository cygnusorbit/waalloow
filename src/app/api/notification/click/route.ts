import { NextResponse } from "next/server";
import { isMaster } from "@/core/auth/master";
import { requireCustomer } from "@/core/auth/request-context";
import { clickTarget, recordEvent } from "@/core/engage/notifications";

/** A customer clicks the button of a banner: the click is counted, then they go to the link the Master saved (never one from this address). */
export async function GET(req: Request) {
  const { session, tenant, db, origin } = await requireCustomer();
  const q = new URL(req.url).searchParams;
  const ruleId = q.get("r") ?? "";
  const variant = q.get("v") ?? "";
  const to = await clickTarget(db, tenant.id, ruleId, variant);
  if (!to) return NextResponse.redirect(new URL("/app", origin));
  const preview = Boolean((session.session as { impersonatedBy?: string | null }).impersonatedBy) || (await isMaster(db, session.user.id));
  if (!preview) await recordEvent(db, tenant.id, ruleId, variant, "click", session.user.id);
  return NextResponse.redirect(to.startsWith("/") ? new URL(to, origin) : to);
}
