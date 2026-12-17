"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { StartLauncher, StartPopupPage } from "./landing/start-modal";
import { buttonClass, inputClass } from "./auth-form-styles";

/**
 * The /start page: the same popup as the homepage, opened at once. Closing it sends the visitor home.
 * `?email=` (from the homepage box without JavaScript) fills the email, `?site=` reads that website.
 */
export function StartWizard({ mailingListId }: { mailingListId?: string }) {
  const q = useSearchParams();
  const router = useRouter();
  return <StartPopupPage initialSite={q.get("site") ?? ""} prefillEmail={q.get("email") ?? ""} mailingListId={mailingListId} onClosed={() => router.push("/")} />;
}

/** The page-builder block: an email box that checks the address and opens the popup, like the one on the homepage. */
export function StartEmailBox({ mailingListId }: { mailingListId?: string }) {
  return (
    <StartLauncher className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap" mailingListId={mailingListId} noteClassName="w-full basis-full text-sm text-neutral-600">
      <label htmlFor="start-email" className="sr-only">Your email</label>
      <input id="start-email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@yourcompany.com" className={`${inputClass} sm:flex-1`} />
      <button type="submit" className={`${buttonClass} shrink-0 sm:w-auto sm:px-5`}>Get your free Backdrop</button>
    </StartLauncher>
  );
}
