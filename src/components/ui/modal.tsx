"use client";
import { useRef, type ReactNode } from "react";
import { buttonStyles } from "./button";
import { Icon, type IconName } from "./icons";

/**
 * An icon button that opens a popup (the browser's own dialog element: it traps focus, closes on Escape and dims the page).
 * With text, the trigger is a labelled button instead of an icon button.
 * The popup body is passed in as children, so a server page can fill it. A click on the dimmed area or on Close shuts it.
 */
export function ModalButton({ icon, label, title, text, children }: { icon?: IconName; label: string; title: ReactNode; text?: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      {text ? (
        <button type="button" onClick={() => dialog.current?.showModal()} className={buttonStyles("primary", "md")}>
          {icon ? <Icon name={icon} className="h-4.5 w-4.5" /> : null}{text}
        </button>
      ) : (
        <button type="button" aria-label={label} title={label} onClick={() => dialog.current?.showModal()} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
          {icon ? <Icon name={icon} /> : null}
        </button>
      )}
      <dialog
        ref={dialog}
        aria-label={label}
        onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
        className="m-auto w-[min(34rem,calc(100%-2rem))] rounded-md bg-card p-0 text-ink shadow-card backdrop:bg-ink/40"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
          <h2 className="text-lg/6.5 font-medium">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"><Icon name="close" /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
        <div className="flex justify-end border-t border-line px-6 py-4">
          <button type="button" onClick={() => dialog.current?.close()} className="inline-flex h-9.5 items-center rounded-md px-5 text-[0.9375rem] font-medium text-muted hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">Close</button>
        </div>
      </dialog>
    </>
  );
}
