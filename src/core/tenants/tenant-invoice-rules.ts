/** Manual invoices the platform sends to a White Label or Enterprise tenant (plan 3a item 5). The Master marks them paid. */
export type TenantInvoiceStatus = "issued" | "paid" | "void";

export const tenantInvoiceNumber = (year: number, seq: number): string => `TI-${year}-${String(seq).padStart(4, "0")}`;

/** Only an issued invoice can be marked paid or voided. A paid one is a record and stays. */
export const canMarkPaid = (s: TenantInvoiceStatus): boolean => s === "issued";
export const canVoid = (s: TenantInvoiceStatus): boolean => s === "issued";
