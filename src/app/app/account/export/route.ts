import { NextResponse } from "next/server";
import { exportUserData } from "@/core/account/account";
import { requireCustomer } from "@/core/auth/request-context";
import { writeAudit } from "@/core/audit/log";

/** Download of the signed-in person's own data. Refused while the Master is viewing as the customer. */
export async function GET() {
  const { session, tenant, db } = await requireCustomer();
  if ((session.session as { impersonatedBy?: string | null }).impersonatedBy) return new NextResponse("Not available while viewing as a customer.", { status: 403 });
  const data = await exportUserData(db, tenant.id, session.user.id);
  await writeAudit(db, tenant.id, { actorId: session.user.id, action: "account.export", target: session.user.id });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-data.json"', "Cache-Control": "no-store" },
  });
}
