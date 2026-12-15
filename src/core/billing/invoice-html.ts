import { formatDate, formatMoney, type Locale } from "../settings/locale.ts";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export type InvoiceView = {
  number: string;
  status: "draft" | "issued" | "void";
  issuedAt: Date;
  seller: { name: string; legalName: string; taxId: string; country: string; contactEmail: string };
  buyerEmail: string;
  description: string;
  currency: string;
  subtotal: number;
  discount: number;
  couponCode: string | null;
  tax: number;
  total: number;
  taxMode: "inclusive" | "exclusive";
  locale: Locale;
};

/** A standalone, printable invoice page. Every value is escaped. Legal wording per country is for an accountant to confirm (plan 7a). */
export const renderInvoiceHtml = (v: InvoiceView): string => {
  // The price before the coupon: with tax included it is the total plus the discount, otherwise the pre-tax subtotal plus the discount.
  const itemAmount = (v.taxMode === "inclusive" ? v.total : v.subtotal) + v.discount;
  const m = (n: number) => esc(formatMoney(n, v.currency, v.locale));
  const row = (label: string, value: string, strong = false) => `<tr><td>${esc(label)}</td><td class="r">${strong ? `<strong>${value}</strong>` : value}</td></tr>`;
  const rows = [
    v.discount > 0 ? row(`Coupon ${v.couponCode ?? ""}`.trim(), `-${m(v.discount)}`) : "",
    row(v.taxMode === "inclusive" ? "Tax included" : "Tax", m(v.tax)),
    row("Total", m(v.total), true),
  ].join("");
  const seller = [v.seller.legalName || v.seller.name, v.seller.taxId ? `Tax ID: ${v.seller.taxId}` : "", v.seller.country, v.seller.contactEmail].filter(Boolean).map(esc).join("<br>");
  return `<!doctype html><html lang="${esc(v.locale.language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ${esc(v.number)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;color:#111;max-width:720px;margin:2rem auto;padding:0 1rem}h1{font-size:1.5rem;margin:0}table{width:100%;border-collapse:collapse;margin-top:1.5rem}td{padding:.5rem 0;border-bottom:1px solid #e5e5e5}.r{text-align:right}.muted{color:#555;font-size:.9rem}.void{color:#b00020;font-weight:600}button{margin-top:1.5rem;padding:.5rem 1rem;font:inherit;cursor:pointer}@media print{button{display:none}}</style></head><body>
<h1>Invoice ${esc(v.number)}</h1>${v.status === "void" ? '<p class="void">This invoice is void (the order was refunded).</p>' : ""}
<p class="muted">Date: ${esc(formatDate(v.issuedAt, v.locale))}</p>
<p><strong>From</strong><br>${seller}</p><p><strong>To</strong><br>${esc(v.buyerEmail)}</p>
<table><thead><tr><td><strong>Item</strong></td><td class="r"><strong>Amount</strong></td></tr></thead><tbody>${row(v.description, m(itemAmount))}</tbody></table>
<table><tbody>${rows}</tbody></table>
<button type="button" onclick="window.print()">Print invoice</button></body></html>`;
};
