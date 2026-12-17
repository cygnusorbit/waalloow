import { requireStaffAs } from "@/core/auth/require-staff";
import { getRequestTenant } from "@/core/auth/request-context";
import { customersToCsv } from "@/core/customers/csv";
import { queryCustomers } from "@/core/customers/people";
import { parseCustomerQuery } from "@/core/customers/query";
import { getDb } from "@/core/db/client";

/** The customers list as a CSV file: the ticked rows when any are ticked, otherwise everyone who matches the filters. */
export async function GET(request: Request) {
  await requireStaffAs("support");
  const { tenant } = await getRequestTenant();
  const query = parseCustomerQuery(new URL(request.url).searchParams);
  const { rows } = await queryCustomers(getDb(), tenant.id, { ...query, page: 1, per: 100000 });
  return new Response(customersToCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="customers.csv"', "Cache-Control": "no-store" },
  });
}
