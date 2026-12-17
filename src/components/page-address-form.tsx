"use client";
import { useId, useState, useTransition } from "react";
import { renamePageAddressAction } from "@/core/pages/actions";
import { inputClass } from "./auth-form-styles";
import { buttonStyles } from "./ui/button";
import { FormMessage } from "./ui/form-card";

/** The address of a page, editable. Leave it empty and it is made from the page title. */
export function PageAddressForm({ id, slug }: { id: string; slug: string }) {
  const field = useId();
  const [value, setValue] = useState(slug);
  const [saved, setSaved] = useState(slug);
  const [msg, setMsg] = useState<{ kind: "error" | "saved"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await renamePageAddressAction(id, value);
      if (r.ok && r.slug !== undefined) {
        setValue(r.slug);
        setSaved(r.slug);
        setMsg({ kind: "saved", text: `Address saved: /${r.slug}` });
      } else setMsg({ kind: "error", text: r.error ?? "Could not change the address." });
    });
  return (
    <div className="flex flex-wrap items-end gap-3 px-4 py-2">
      <div className="min-w-64 flex-1">
        <label htmlFor={field} className="mb-1 block text-[0.8125rem] text-ink">Address (/…)</label>
        <input id={field} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") save(); }} maxLength={100} autoComplete="off" className={inputClass} />
      </div>
      <button type="button" onClick={save} disabled={pending || value === saved} className={buttonStyles("secondary", "md")}>Save address</button>
      <p className="basis-full text-[0.8125rem] text-muted">Leave it empty to make the address from the page title.</p>
      {msg ? <div className="basis-full"><FormMessage kind={msg.kind}>{msg.text}</FormMessage></div> : null}
    </div>
  );
}
