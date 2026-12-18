import { matchesSearch } from "../list-query.ts";

export type ExportFilters = { status?: string; source?: string; list?: string; q?: string };
type Row = { id: string; email: string; source: string; confirmedAt?: Date | null; optedOutAt: Date | null };

/** The state shown on the Subscribers page for one row. */
export const optinState = (r: Pick<Row, "confirmedAt" | "optedOutAt">): "Subscribed" | "Pending" | "Unsubscribed" =>
  r.optedOutAt ? "Unsubscribed" : r.confirmedAt ? "Subscribed" : "Pending";

/** The rows the Subscribers page shows for these filters, all pages of them. `listsOf` maps a subscriber id to the ids of its mailing lists. */
export const selectForExport = <T extends Row>(rows: T[], f: ExportFilters, listsOf: Map<string, string[]>): T[] =>
  rows.filter(
    (r) =>
      (!f.status || optinState(r) === f.status) &&
      (!f.source || r.source === f.source) &&
      (!f.list || (listsOf.get(r.id) ?? []).includes(f.list)) &&
      matchesSearch(f.q, r.email, r.source),
  );

/** A file name that is safe in a download header: letters, digits and dashes only. */
export const exportFileName = (listName?: string): string => {
  const slug = (listName ?? "").normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 40);
  return slug ? `subscribers-${slug}.csv` : "subscribers.csv";
};
