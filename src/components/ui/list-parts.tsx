import type { ReactNode } from "react";
import { inputClass } from "@/components/auth-form-styles";
import { PER_PAGE_CHOICES } from "@/core/list-query";
import { FilterSelect } from "@/components/ui/filter-select";
import { Pagination } from "@/components/ui/table-card";

/**
 * The pieces every list page shares, so all of them look and behave like the reference's user list.
 * Put ListToolbar in a TableCard's toolbar, ListFooter in its footer, and ListForms once anywhere on the page:
 * the page-size box, the search box and the filter dropdowns all belong to the form that ListForms draws.
 */
export function ListToolbar({ per, q, searchLabel, actions, lead }: { per: number; q?: string; searchLabel: string; actions?: ReactNode; lead?: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-24"><FilterSelect name="per" label="Rows per page" value={String(per)} options={PER_PAGE_CHOICES.map((n) => ({ value: String(n), label: String(n) }))} /></div>
        {lead}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-64"><input type="search" name="q" form="filters" defaultValue={q ?? ""} placeholder={searchLabel} aria-label={searchLabel} autoComplete="off" className={inputClass} /></div>
        {actions}
      </div>
    </>
  );
}

/** "Showing 1 to 10 of 50 customers" on the left, the page buttons on the right. */
export function ListFooter({ from, to, total, noun, page, pages, hrefFor }: { from: number; to: number; total: number; noun: string; page: number; pages: number; hrefFor: (page: number) => string }) {
  return (
    <>
      <span role="status">Showing {from} to {to} of {total} {noun}</span>
      <Pagination page={page} pages={pages} hrefFor={hrefFor} label={`${noun} pages`} arrows />
    </>
  );
}

/** The empty form the page-size box, the search box and the filters point at. Changing a dropdown sends it. */
export function ListForms({ action, hidden }: { action: string; hidden?: Record<string, string> }) {
  return (
    <form id="filters" method="get" action={action}>
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    </form>
  );
}
