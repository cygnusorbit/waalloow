import { headers } from "next/headers";
import { getAuth } from "@/core/auth";
import { isMaster } from "@/core/auth/master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { listOptins, optinsToCsv } from "@/core/email/optins";

export async function GET() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !(await isMaster(getDb(), session.user.id))) return new Response("Not found", { status: 404 });
  const { tenant } = await getRequestTenant();
  const rows = await listOptins(getDb(), tenant.id, 100000);
  return new Response(optinsToCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="optins.csv"', "Cache-Control": "no-store" },
  });
}
