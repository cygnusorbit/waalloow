"use client";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, useTransition, type KeyboardEvent } from "react";
import type { ScanResult } from "@/modules/backscreen/scan";
import { startWizardAction, scanSitePublicAction, type StartState } from "@/modules/backscreen/start-action";
import { STYLE_LABELS } from "@/modules/backscreen/styles";
import { buttonClass, inputClass } from "./auth-form-styles";
import { ToggleSwitch } from "./toggle-switch";
import { Icon } from "@/components/ui/icons";
import { buttonStyles } from "@/components/ui/button";

const secondaryClass = `${buttonStyles("secondary", "md")} disabled:opacity-50`;
const STEPS = ["Your brand", "Pick a room", "Your email"] as const;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const DEFAULT_STYLE = STYLE_LABELS[0]?.value ?? "";

/** The 3-step wizard (plan section 2): 1 logo scan or upload, or continue without a logo; 2 room style with Skip; 3 email. */
export function StartWizard({ optinText, privacyUrl, termsUrl }: { optinText: string; privacyUrl: string; termsUrl: string }) {
  const initialSite = useSearchParams().get("site") ?? "";
  const [state, formAction, pending] = useActionState<StartState, FormData>(startWizardAction, undefined);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [site, setSite] = useState(initialSite);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#336699");
  const [logo, setLogo] = useState<File | null>(null);
  const [noLogo, setNoLogo] = useState(false);
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [email, setEmail] = useState("");
  const [optin, setOptin] = useState(false);
  const [scan, setScan] = useState<ScanResult>();
  const [scanning, startScan] = useTransition();
  const [problem, setProblem] = useState("");

  const runScan = () =>
    startScan(async () => {
      const fd = new FormData();
      fd.set("siteUrl", site);
      const r = await scanSitePublicAction(undefined, fd);
      setScan(r);
      if (r.brandName && !name) setName(r.brandName);
      if (r.brandColor) setColor(r.brandColor);
    });

  const finishStep1 = (withoutLogo: boolean) => {
    if (!name.trim()) return setProblem("Type your brand or company name.");
    if (!withoutLogo && logo && logo.size > MAX_LOGO_BYTES) return setProblem("The logo must be smaller than 2 MB.");
    setProblem("");
    setNoLogo(withoutLogo);
    setStep(2);
  };

  const submit = (fd: FormData) => {
    if (logo && !noLogo) fd.set("logo", logo);
    formAction(fd);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== "Enter" || step === 3 || (e.target as HTMLElement).tagName !== "INPUT") return;
    e.preventDefault();
    if (step === 1) finishStep1(false);
    else setStep(3);
  };

  if (state?.sentTo) {
    return (
      <div role="status" className="space-y-2 rounded-md bg-green-50 p-4 text-sm text-green-900">
        <p className="font-medium">Check your email</p>
        <p>We sent a link to {state.sentTo}. It works once and expires in 15 minutes. When you open it, we make your backdrop.</p>
      </div>
    );
  }

  return (
    <form action={submit} onKeyDown={onKeyDown} className="space-y-6 rounded-md bg-card p-6 shadow-card">
      <p className="sr-only" aria-live="polite">Step {step} of 3</p>
      <ol aria-label="Steps" className="flex items-center gap-2">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const done = step > n;
          return (
            <li key={label} aria-current={step === n ? "step" : undefined} className="flex flex-1 items-center gap-3 last:flex-none">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[0.9375rem] font-medium ${step >= n ? "bg-primary text-primary-fg" : "bg-primary/16 text-primary"}`}>{done ? <Icon name="check" /> : n}</span>
              <span className={`hidden whitespace-nowrap text-[0.9375rem] font-medium sm:inline ${step === n ? "text-ink" : "text-muted"}`}>{label}</span>
              {i < STEPS.length - 1 ? <span aria-hidden="true" className="h-px flex-1 bg-line" /> : null}
            </li>
          );
        })}
      </ol>
      <input type="hidden" name="noLogo" value={noLogo ? "1" : "0"} />

      <div hidden={step !== 1} className="space-y-4">
        <h2 className="text-lg font-semibold">Your brand</h2>
        <div>
          <label className="block text-sm font-medium" htmlFor="siteUrl">Your website (optional)</label>
          <div className="mt-1 flex gap-2">
            <input id="siteUrl" name="siteUrl" value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourcompany.com" className={inputClass} />
            <button type="button" onClick={runScan} disabled={scanning || !site.trim()} className={`${secondaryClass} shrink-0`}>{scanning ? "Scanning…" : "Scan"}</button>
          </div>
          {scan?.error ? <p role="alert" className="mt-1 text-sm text-red-600">{scan.error}</p> : null}
          {scan && !scan.error ? <p className="mt-1 text-sm text-neutral-600">{scan.logoFound ? "We found your logo and will use it." : "We could not find a logo, so we will use your name as a wordmark. You can upload one below."}</p> : null}
        </div>
        <label className="block text-sm font-medium">
          Brand or company name
          <input name="brandName" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <label className="block text-sm font-medium">
          Logo (optional, PNG, JPG or WebP, up to 2 MB)
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" />
        </label>
        <label className="block text-sm font-medium">
          Brand colour
          <input name="brandColor" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mt-1 block h-10 w-20 rounded border border-neutral-300" />
        </label>
        {problem && step === 1 ? <p role="alert" className="text-sm text-red-600">{problem}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => finishStep1(false)} className={`${buttonClass} sm:w-auto sm:px-5`}>Continue</button>
          <button type="button" onClick={() => finishStep1(true)} className={secondaryClass}>Continue without logo</button>
        </div>
      </div>

      <div hidden={step !== 2} className="space-y-4">
        <h2 className="text-lg font-semibold">Pick a room</h2>
        <fieldset>
          <legend className="sr-only">Room style</legend>
          <div className="space-y-2">
            {STYLE_LABELS.map((s) => (
              <label key={s.value} className="flex items-center gap-2 text-sm">
                <input type="radio" name="style" value={s.value} checked={style === s.value} onChange={() => setStyle(s.value)} /> {s.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setStep(1)} className={secondaryClass}>Back</button>
          <button type="button" onClick={() => setStep(3)} className={`${buttonClass} sm:w-auto sm:px-5`}>Continue</button>
          <button type="button" onClick={() => { setStyle(DEFAULT_STYLE); setStep(3); }} className={secondaryClass}>Skip</button>
        </div>
      </div>

      <div hidden={step !== 3} className="space-y-4">
        <h2 className="text-lg font-semibold">Your email</h2>
        <p className="text-sm text-neutral-600">We email you a one-time link. When you open it, we make your backdrop. No password needed.</p>
        <label className="block text-sm font-medium">
          Email
          <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputClass} mt-1`} />
        </label>
        <ToggleSwitch name="optin" label={optinText} checked={optin} onChange={(e) => setOptin(e.target.checked)} />
        {privacyUrl || termsUrl ? (
          <p className="text-xs text-neutral-600">
            {termsUrl ? <a href={termsUrl} className="underline">Terms</a> : null}
            {termsUrl && privacyUrl ? " · " : null}
            {privacyUrl ? <a href={privacyUrl} className="underline">Privacy policy</a> : null}
          </p>
        ) : null}
        {state?.error ? <p role="alert" className="text-sm text-red-600">{state.error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setStep(2)} className={secondaryClass}>Back</button>
          <button type="submit" disabled={pending} className={`${buttonClass} sm:w-auto sm:px-5`}>{pending ? "Sending…" : "Create my backdrop"}</button>
        </div>
      </div>
    </form>
  );
}
