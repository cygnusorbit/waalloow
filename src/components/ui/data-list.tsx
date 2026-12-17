import type { ReactNode } from "react";
import { ExportCsv } from "@/components/ui/export-csv";
import { ListFooter, ListForms, ListToolbar } from "@/components/ui/list-parts";
import { RowTick, SelectAll } from "@/components/ui/select-all";
import { TableCard } from "@/components/ui/table-card";
import { listHref, matchesSearch, paginate, parseListQuery } from "@/core/list-query";

export type DataColumn<T> = { head: string; cell: (row: T) => ReactNode; className?: string; actions?: boolean };

/**
 * A list page's table in the reference's user-list pattern, for a list that is already loaded: page size, search, Export,
 * tick boxes, "Showing 1 to 10 of 50" and page buttons. Use one per page. Pages that filter on the server build the same parts by hand.
 */
export function DataList<T>({ base, search, hidden, title, subtitle, noun, searchLabel, rows, searchText, columns, rowKey, rowLabel, empty, filename }: {
  base: string;
  search: URLSearchParams;
  hidden?: Record<string, string>;
  title: string;
  subtitle?: ReactNode;
  noun: string;
  searchLabel: string;
  rows: T[];
  searchText: (row: T) => (string | null | undefined)[];
  columns: DataColumn<T>[];
  rowKey: (row: T) => string;
  rowLabel: (row: T) => string;
  empty: string;
  filename: string;
}) {
  const query = parseListQuery(search);
  const shown = paginate(rows.filter((r) => matchesSearch(query.q, ...searchText(r))), query);
  const hrefFor = (page: number) => {
    const s = new URLSearchParams((listHref("x", query, page).split("?")[1]) ?? "");
    for (const [k, v] of Object.entries(hidden ?? {})) s.set(k, v);
    const text = s.toString();
    return `${base}${text ? `?${text}` : ""}`;
  };
  return (
    <>
      <TableCard
        title={title}
        subtitle={subtitle}
        toolbar={<ListToolbar per={query.per} q={query.q} searchLabel={searchLabel} actions={<ExportCsv filename={filename} />} />}
        footer={<ListFooter from={shown.from} to={shown.to} total={shown.total} noun={noun} page={shown.page} pages={shown.pages} hrefFor={hrefFor} />}
      >
        {shown.rows.length === 0 ? <p className="px-6 py-5 text-[0.9375rem] text-muted">{rows.length === 0 ? empty : `No ${noun} found.`}</p> : (
          <table className="w-full text-start text-sm">
            <thead>
              <tr>
                <th className="w-10"><SelectAll label={`Select all ${noun} on this page`} /></th>
                {columns.map((c) => <th key={c.head + String(c.actions)} {...(c.actions ? { "data-skip-export": "" } : {})}>{c.head}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.rows.map((r) => (
                <tr key={rowKey(r)} className="align-middle">
                  <td><RowTick label={`Select ${rowLabel(r)}`} /></td>
                  {columns.map((c) => <td key={c.head + String(c.actions)} className={c.className}>{c.cell(r)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
      <ListForms action={base} hidden={hidden} />
    </>
  );
}
