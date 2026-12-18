import { headers } from "next/headers";
import { getAuth } from "@/core/auth";
import { isMaster } from "@/core/auth/master";
import { getRequestTenant } from "@/core/auth/request-context";
import { getDb } from "@/core/db/client";
import { exportFileName, selectForExport } from "@/core/email/optin-export";
import { listMailingLists, listsByOptin } from "@/core/email/mailing-lists";
import { listOptins, optinsToCsv } from "@/core/email/optins";

/** All subscribers, or the ones the Subscribers page shows for ?status=, ?source=, ?list= (a mailing list id) and ?q= . */
export async function GET(request: Request) {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !(await isMaster(getDb(), session.user.id))) return new Response("Not found", { status: 404 });
  const { tenant } = await getRequestTenant();
  const db = getDb();
  const ask = new URL(request.url).searchParams;
  const filters = { status: ask.get("status") ?? "", source: ask.get("source") ?? "", list: ask.get("list") ?? "", q: ask.get("q") ?? "" };
  const lists = await listMailingLists(db, tenant.id);
  const list = filters.list ? lists.find((l) => l.id === filters.list) : undefined;
  if (filters.list && !list) return new Response("Not found", { status: 404 });
  const all = await listOptins(db, tenant.id, 100000);
  const rows = selectForExport(all, filters, await listsByOptin(db, tenant.id));
  return new Response(optinsToCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${exportFileName(list?.name)}"`, "Cache-Control": "no-store" },
  });
}
