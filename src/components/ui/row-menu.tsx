"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";

/**
 * The three-dot button at the end of a table row. It opens a small menu that sits above the table, so a scrolling table never clips it.
 * Closes on a click elsewhere, on Escape, on scroll and on resize.
 */
export function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!document.getElementById(menuId)?.contains(t) && !button.current?.contains(t)) close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [pos, menuId]);
  const toggle = () => {
    if (pos || !button.current) return setPos(null);
    const r = button.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
  };
  return (
    <>
      <button ref={button} type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={pos !== null} aria-controls={menuId} onClick={toggle} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
        <Icon name="dots" />
      </button>
      {pos ? (
        <div id={menuId} role="menu" style={{ position: "fixed", top: pos.top, right: pos.right }} className="z-50 min-w-44 rounded-md border border-line bg-card p-1 shadow-card">
          {children}
        </div>
      ) : null}
    </>
  );
}
