"use client";
import { checkboxClass } from "./menu-styles";

/**
 * The box in a table's header that ticks or clears every row box. With a form id it works on the row boxes of that form;
 * without one it works on the RowTick boxes of its own table.
 */
export function SelectAll({ form, label }: { form?: string; label: string }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      className={checkboxClass}
      onChange={(e) => {
        const on = e.currentTarget.checked;
        const boxes = form
          ? document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="id"][form="${form}"]`)
          : (e.currentTarget.closest("table") ?? document).querySelectorAll<HTMLInputElement>("input[data-row-tick]");
        boxes.forEach((box) => { box.checked = on; });
      }}
    />
  );
}

/** A row's own box in a table that has a SelectAll without a form. Export uses the ticked rows. */
export function RowTick({ label }: { label: string }) {
  return <input type="checkbox" data-row-tick="" aria-label={label} className={checkboxClass} />;
}
