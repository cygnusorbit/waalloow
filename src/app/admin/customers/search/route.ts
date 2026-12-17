import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { searchCustomers } from "@/core/customers/search";
import { getDb } from "@/core/db/client";

/** Customer pick list for the admin forms: ?q=text returns up to 8 matches as JSON. Staff only. */
export async function GET(request: Request) {
  await requireStaffAs(["support", "finance"]);
  const { tenant } = await getRequestTenant();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json(await searchCustomers(getDb(), tenant.id, q), { headers: { "Cache-Control": "no-store" } });
}
