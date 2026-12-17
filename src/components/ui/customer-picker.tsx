"use client";
import { useEffect, useId, useRef, useState } from "react";
import { inputClass } from "../auth-form-styles";
import { PersonCell } from "./avatar";
import { Field } from "./field";
import { Icon } from "./icons";

type Choice = { email: string; name: string };

/**
 * A "Customer email" field that is picked, not typed. Click it: a list of customer accounts opens with a search box on top.
 * Choosing one fills the field; the form sends it under `name` (the email). The list sits above the page so a card never clips it.
 */
export function CustomerPicker({ label = "Customer email", name = "email", wide }: { label?: string; name?: string; wide?: boolean }) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState<{ top: number; left: number; width: number } | null>(null);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Choice[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const id = useId();
  const listId = `${id}-list`;

  const close = (refocus = false) => {
    setOpen(null);
    if (refocus) field.current?.focus();
  };
  const show = () => {
    if (open || !field.current) return;
    const r = field.current.getBoundingClientRect();
    setQ("");
    setActive(0);
    setOpen({ top: r.bottom + 4, left: r.left, width: r.width });
  };
  const choose = (c: Choice) => {
    setValue(c.email);
    close(true);
  };

  // Load the list when it opens and as the search text changes (after a short pause).
  useEffect(() => {
    if (!open) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setState("loading");
      try {
        const res = await fetch(`/admin/customers/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal, headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error("bad status");
        setItems((await res.json()) as Choice[]);
        setActive(0);
        setState("idle");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState("failed");
      }
    }, q ? 200 : 0);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [open, q]);

  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  // Close on a click elsewhere, on scroll and on resize.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!document.getElementById(`${id}-panel`)?.contains(t) && !field.current?.contains(t)) close();
    };
    const away = () => close();
    window.addEventListener("scroll", away, true);
    window.addEventListener("resize", away);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", away);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, id]);

  // A saved form is cleared by the browser; the picker follows.
  useEffect(() => {
    const form = field.current?.form;
    if (!form) return;
    const onReset = () => setValue("");
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const c = items[active];
      if (c) choose(c);
    }
  };

  return (
    <Field label={label} htmlFor={id} wide={wide}>
      <div className="relative">
        <input
          ref={field}
          id={id}
          name={name}
          type="text"
          readOnly
          required
          value={value}
          placeholder="Choose a customer"
          role="combobox"
          aria-expanded={open !== null}
          aria-controls={listId}
          aria-haspopup="listbox"
          autoComplete="off"
          onClick={show}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
              e.preventDefault();
              show();
            }
          }}
          className={`${inputClass} cursor-pointer pe-10`}
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-muted"><Icon name="chevron" className="h-4.5 w-4.5 rotate-90" /></span>
      </div>
      {open ? (
        <div id={`${id}-panel`} style={{ position: "fixed", top: open.top, left: open.left, width: open.width }} className="z-50 rounded-md border border-line bg-card shadow-card">
          <div className="border-b border-line p-2">
            <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onSearchKey} placeholder="Search by name or email" aria-label="Search customers" autoComplete="off" className={inputClass} />
          </div>
          <ul id={listId} role="listbox" aria-label="Customers" className="max-h-64 overflow-y-auto p-1">
            {items.map((c, i) => (
              <li key={c.email} role="option" aria-selected={c.email === value}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => choose(c)} className={`flex w-full items-center rounded-md px-2 py-1.5 text-start ${i === active ? "bg-primary/10" : ""}`}>
                  <PersonCell name={c.name || c.email} line={c.name ? c.email : undefined} />
                </button>
              </li>
            ))}
            {state === "idle" && items.length === 0 ? <li className="px-3 py-3 text-[0.9375rem] text-muted">No customer matches that.</li> : null}
            {state === "loading" && items.length === 0 ? <li className="px-3 py-3 text-[0.9375rem] text-muted">Searching...</li> : null}
            {state === "failed" ? <li role="alert" className="px-3 py-3 text-[0.9375rem] text-danger-ink">The list could not be loaded. Close it and try again.</li> : null}
          </ul>
        </div>
      ) : null}
    </Field>
  );
}
