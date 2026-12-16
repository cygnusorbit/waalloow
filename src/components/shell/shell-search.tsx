"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/icons";

export type SearchItem = { label: string; group: string; href: string };

/**
 * Search box of the top bar: finds menu items by name (or group name) and opens the page.
 * Ctrl+K or Cmd+K focuses it; arrow keys move, Enter opens, Escape closes.
 */
export function ShellSearch({ items, placeholder, emptyText }: { items: SearchItem[]; placeholder: string; emptyText: string }) {
  const router = useRouter();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = query.trim().toLowerCase();
  const results = useMemo(
    () => (q === "" ? [] : items.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)).slice(0, 8)),
    [items, q],
  );
  const activeIndex = Math.min(active, results.length - 1);
  const showPopup = open && q !== "";

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, []);

  const go = (href: string) => {
    setQuery("");
    setOpen(false);
    setActive(0);
    input.current?.blur();
    router.push(href);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + results.length) % results.length);
    } else if (e.key === "Enter") {
      const hit = results[activeIndex];
      if (hit) {
        e.preventDefault();
        go(hit.href);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div ref={box} className="relative w-full max-w-sm">
      <Icon name="search" className="pointer-events-none absolute start-0 top-1/2 h-5.5 w-5.5 -translate-y-1/2 text-ink" />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={placeholder}
        aria-expanded={showPopup && results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPopup && results.length > 0 ? `${listId}-${activeIndex}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        className="h-10 w-full bg-transparent ps-8 pe-2 text-[0.9375rem] text-ink placeholder:text-muted"
      />
      {showPopup ? (
        <div className="absolute start-0 top-12 z-30 w-full min-w-64 rounded-md bg-card p-2 shadow-float ring-1 ring-line">
          {results.length > 0 ? (
            <ul id={listId} role="listbox" aria-label={placeholder}>
              {results.map((r, i) => (
                <li
                  key={r.href}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    go(r.href);
                  }}
                  className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-md px-3 py-2 text-sm text-ink ${i === activeIndex ? "bg-shell" : ""}`}
                >
                  <span className="truncate">{r.label}</span>
                  {r.group ? <span className="shrink-0 text-xs text-muted">{r.group}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="px-3 py-2 text-sm text-muted">{emptyText}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
