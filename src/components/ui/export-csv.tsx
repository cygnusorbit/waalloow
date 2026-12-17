"use client";
import { buttonStyles } from "./button";
import { Icon } from "./icons";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
/** A cell that starts with = + - or @ would run as a formula in a spreadsheet, so it gets a leading quote mark. */
const csvCell = (s: string) => {
  const safe = /^[=+\-@]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/**
 * "Export" for a table that has no server export: downloads the table next to it as a CSV file, the ticked rows when any are ticked,
 * otherwise every row on the page. Columns with no heading, or marked data-skip-export (the action columns), are left out.
 */
export function ExportCsv({ filename }: { filename: string }) {
  const run = (button: HTMLElement) => {
    let box: HTMLElement | null = button.parentElement;
    while (box && !box.querySelector("table")) box = box.parentElement;
    const table = box?.querySelector("table");
    if (!table) return;
    const heads = [...table.querySelectorAll<HTMLElement>("thead th")];
    const keep = heads.map((th) => !th.querySelector("input") && !th.hasAttribute("data-skip-export") && clean(th.textContent ?? "") !== "");
    const rows = [...table.querySelectorAll<HTMLTableRowElement>("tbody tr")].filter((tr) => tr.cells.length === heads.length);
    const ticked = rows.filter((tr) => tr.querySelector<HTMLInputElement>("input[data-row-tick]:checked"));
    const lines = [heads.filter((_, i) => keep[i]).map((th) => csvCell(clean(th.textContent ?? ""))).join(",")];
    for (const tr of ticked.length ? ticked : rows) lines.push([...tr.cells].filter((_, i) => keep[i]).map((td) => csvCell(clean(td.textContent ?? ""))).join(","));
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <button type="button" onClick={(e) => run(e.currentTarget)} className={buttonStyles("secondary", "md")}>
      <Icon name="upload" className="h-4.5 w-4.5" />Export
    </button>
  );
}
