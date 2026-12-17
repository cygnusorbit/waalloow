/** The address's search parameters of a Next.js page, as URLSearchParams. */
export const paramsOf = (raw: Record<string, string | string[] | undefined>): URLSearchParams => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of [v].flat()) if (x !== undefined) p.append(k, x);
  return p;
};

/** Page sizes every list page offers, and the one it starts with. */
export const PER_PAGE_CHOICES = [10, 25, 50, 100] as const;
export const DEFAULT_PER_PAGE = 10;

/** What the address of a list page asks for: a search word, a choice for each filter, the page and the page size. */
export type ListQuery = { q?: string; filters: Record<string, string>; page: number; per: number };

/** Reads the address into a checked query. Anything unexpected is ignored, never an error. filterKeys names the filters the page has. */
export const parseListQuery = (sp: URLSearchParams, filterKeys: string[] = []): ListQuery => {
  const per = Number(sp.get("per"));
  const filters: Record<string, string> = {};
  for (const key of filterKeys) {
    const v = sp.get(key)?.trim() ?? "";
    if (v && v.length <= 64) filters[key] = v;
  }
  return {
    q: sp.get("q")?.trim().slice(0, 100) || undefined,
    filters,
    per: (PER_PAGE_CHOICES as readonly number[]).includes(per) ? per : DEFAULT_PER_PAGE,
    page: Math.max(1, Math.floor(Number(sp.get("page"))) || 1),
  };
};

/** One page of an already filtered list, with the numbers for "Showing 1 to 10 of 50". */
export const paginate = <T>(rows: T[], query: Pick<ListQuery, "page" | "per">) => {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / query.per));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * query.per;
  return { rows: rows.slice(start, start + query.per), total, page, pages, from: total === 0 ? 0 : start + 1, to: Math.min(total, start + query.per) };
};

/** The address of a list page for a query and page number, leaving out what is just the default. */
export const listHref = (base: string, query: ListQuery, page = 1): string => {
  const s = new URLSearchParams();
  if (query.q) s.set("q", query.q);
  for (const [k, v] of Object.entries(query.filters)) s.set(k, v);
  if (query.per !== DEFAULT_PER_PAGE) s.set("per", String(query.per));
  if (page > 1) s.set("page", String(page));
  const text = s.toString();
  return `${base}${text ? `?${text}` : ""}`;
};

/** Does any of these texts contain the search word? Case does not matter. */
export const matchesSearch = (q: string | undefined, ...texts: (string | null | undefined)[]): boolean => !q || texts.some((t) => (t ?? "").toLowerCase().includes(q.toLowerCase()));
