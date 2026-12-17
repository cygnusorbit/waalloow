import { DEFAULT_PER_PAGE, PER_PAGE_CHOICES } from "../list-query.ts";

import { TENANT_ROLES, type TenantRole } from "./people.ts";

export { DEFAULT_PER_PAGE, PER_PAGE_CHOICES };
export type CustomerStatus = "active" | "suspended";

export type CustomerListQuery = { q?: string; role?: TenantRole; plan?: string; status?: CustomerStatus; page: number; per: number; ids: string[] };

const isRole = (v: string | null): v is TenantRole => v !== null && (TENANT_ROLES as readonly string[]).includes(v);

/** Reads the address of the customers page (or of its export) into a checked query. Anything unexpected is ignored, never an error. */
export const parseCustomerQuery = (sp: URLSearchParams): CustomerListQuery => {
  const q = sp.get("q")?.trim().slice(0, 100) || undefined;
  const role = sp.get("role");
  const plan = sp.get("plan") ?? "";
  const status = sp.get("status");
  const per = Number(sp.get("per"));
  return {
    q,
    role: isRole(role) ? role : undefined,
    plan: /^[a-z][a-z0-9_-]{0,63}$/.test(plan) ? plan : undefined,
    status: status === "active" || status === "suspended" ? status : undefined,
    per: (PER_PAGE_CHOICES as readonly number[]).includes(per) ? per : DEFAULT_PER_PAGE,
    page: Math.max(1, Math.floor(Number(sp.get("page"))) || 1),
    ids: sp.getAll("id").filter((v) => v.length > 0 && v.length <= 191).slice(0, 1000),
  };
};

/** The address of the customers page for a query and page number, leaving out what is just the default. */
export const customersHref = (query: CustomerListQuery, page = 1): string => {
  const s = new URLSearchParams();
  if (query.q) s.set("q", query.q);
  if (query.role) s.set("role", query.role);
  if (query.plan) s.set("plan", query.plan);
  if (query.status) s.set("status", query.status);
  if (query.per !== DEFAULT_PER_PAGE) s.set("per", String(query.per));
  if (page > 1) s.set("page", String(page));
  const text = s.toString();
  return `/admin/customers${text ? `?${text}` : ""}`;
};
