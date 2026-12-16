"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** The round avatar in the top bar. Opens a small panel with the caller's links; closes on outside click, Escape and navigation. */
export function AccountMenu({ email, label = "Account", children }: { email: string; label?: string; children: ReactNode }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpenPath(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPath(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initial = email.trim().charAt(0).toUpperCase() || "?";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpenPath(open ? null : pathname)}
        className="relative flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {initial}
        <span aria-hidden="true" className="absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-success" />
      </button>
      {open ? (
        <div className="absolute end-0 top-12 z-30 w-64 rounded-lg bg-card p-2 shadow-float ring-1 ring-line">
          <p className="truncate px-3 py-2 text-sm text-muted">{email}</p>
          <div className="space-y-0.5 border-t border-line pt-1">{children}</div>
        </div>
      ) : null}
    </div>
  );
}
