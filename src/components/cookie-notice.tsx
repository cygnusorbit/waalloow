"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { buttonClass } from "./auth-form-styles";

export const COOKIE_CHOICE = "cookie_choice";

/** Reads the visitor's choice. Optional cookies (for example analytics, later) may only be used when this is "accepted". */
export const readCookieChoice = (cookie: string): "accepted" | "declined" | null => {
  const m = new RegExp(`(?:^|; )${COOKIE_CHOICE}=(accepted|declined)`).exec(cookie);
  return m ? (m[1] as "accepted" | "declined") : null;
};

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
/** "none" means no choice yet. The server never shows the notice (it cannot read the browser's cookie), so there is no mismatch. */
const getSnapshot = () => readCookieChoice(document.cookie) ?? "none";
const getServerSnapshot = () => "hidden";

/** Small banner at the bottom of public pages. Today the site sets only the cookies it needs, so both buttons keep it that way. */
export function CookieNotice() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (state !== "none") return null;
  const choose = (value: "accepted" | "declined") => {
    document.cookie = `${COOKIE_CHOICE}=${value}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    listeners.forEach((l) => l());
  };
  return (
    <div role="region" aria-label="Cookie notice" className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-(--surface) p-4 text-sm shadow-lg">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-neutral-700">We use the cookies needed to keep you signed in. Optional cookies, such as analytics, are used only if you accept. <Link href="/cookies" className="underline">Cookie policy</Link></p>
        <div className="flex gap-2">
          <button type="button" onClick={() => choose("declined")} className="rounded-(--radius) border border-neutral-300 px-3 py-2 font-medium hover:bg-neutral-100">Decline</button>
          <button type="button" onClick={() => choose("accepted")} className={`${buttonClass} w-auto`}>Accept</button>
        </div>
      </div>
    </div>
  );
}
