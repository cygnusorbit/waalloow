"use client";
import { inputClass } from "../auth-form-styles";

/** A dropdown that belongs to a form elsewhere on the page (by id) and sends it as soon as the choice changes. */
export function FilterSelect({ name, label, value, options, allLabel, form = "filters" }: { name: string; label: string; value: string; options: { value: string; label: string }[]; allLabel?: string; form?: string }) {
  return (
    <select
      name={name}
      form={form}
      aria-label={label}
      defaultValue={value}
      onChange={(e) => {
        const f = e.currentTarget.form;
        if (f) f.requestSubmit();
      }}
      className={inputClass}
    >
      {allLabel !== undefined ? <option value="">{allLabel}</option> : null}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
