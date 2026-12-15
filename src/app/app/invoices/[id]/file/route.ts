import { headers } from "next/headers";
import { getAuth } from "@/core/auth";
import { getRequestTenant } from "@/core/auth/request-context";
import { renderInvoiceHtml } from "@/core/billing/invoice-html";
import { getInvoiceFor } from "@/core/billing/invoices";
import { getDb } from "@/core/db/client";
import { tenantUsers, user } from "@/core/db/schema";
import { getLocale } from "@/core/settings/locale";
import { getGeneralSettings } from "@/core/settings/platform-settings";
import { and, eq } from "drizzle-orm";

/** A customer's own invoice as a standalone page. `?download=1` saves it as a file. Anyone else gets a plain 404. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { tenant } = await getRequestTenant();
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return new Response("Not found", { status: 404 });
  const db = getDb();
  const [member] = await db.select({ role: tenantUsers.role }).from(tenantUsers).where(and(eq(tenantUsers.tenantId, tenant.id), eq(tenantUsers.userId, session.user.id))).limit(1);
  if (!member) return new Response("Not found", { status: 404 });
  const found = await getInvoiceFor(db, tenant.id, session.user.id, id);
  if (!found) return new Response("Not found", { status: 404 });
  const general = await getGeneralSettings(db, tenant.id);
  const [buyer] = await db.select({ email: user.email }).from(user).where(eq(user.id, found.order.userId)).limit(1);
  const html = renderInvoiceHtml({
    number: found.invoice.number, status: found.invoice.status, issuedAt: found.invoice.createdAt,
    seller: { name: general.businessName || tenant.name, legalName: general.legalName, taxId: general.taxId, country: general.country, contactEmail: general.contactEmail },
    buyerEmail: buyer?.email ?? session.user.email,
    description: found.order.kind === "credits" ? `${found.order.credits ?? 0} credits` : "BackScreen backdrop",
    currency: found.order.currency, subtotal: found.order.subtotal, discount: found.order.discount, couponCode: found.order.couponCode,
    tax: found.order.tax, total: found.order.total, taxMode: found.order.taxMode, locale: await getLocale(db, tenant.id),
  });
  const download = new URL(req.url).searchParams.get("download") === "1";
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="invoice-${found.invoice.number}.html"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
